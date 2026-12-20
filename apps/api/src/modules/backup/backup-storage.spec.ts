import { mkdtemp, readFile, rm, stat, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import {
  LocalDirTarget,
  S3Target,
  parseRetention,
  targetsFromEnv,
  type S3TargetConfig,
} from "./backup-storage";

describe("LocalDirTarget", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "arcula-target-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("writes a private file, lists snapshots in order and removes them", async () => {
    const target = new LocalDirTarget(join(dir, "nested"));
    expect(await target.list()).toEqual([]);
    await target.write("arcula-2026-02.json.gz", Buffer.from("b"));
    const path = await target.write("arcula-2026-01.json.gz", Buffer.from("a"));
    expect(await readFile(path, "utf8")).toBe("a");
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    await writeFile(join(dir, "nested", "other.txt"), "x");

    expect(await target.list()).toEqual(["arcula-2026-01.json.gz", "arcula-2026-02.json.gz"]);
    await target.remove(["arcula-2026-01.json.gz"]);
    expect(await target.list()).toEqual(["arcula-2026-02.json.gz"]);
  });

  it("never overwrites a snapshot with the same name", async () => {
    const target = new LocalDirTarget(dir);
    await target.write("arcula-x.json.gz", Buffer.from("a"));
    await expect(target.write("arcula-x.json.gz", Buffer.from("b"))).rejects.toThrow(/EEXIST/);
  });

  it("rethrows list errors other than a missing folder", async () => {
    const file = join(dir, "a-file");
    await writeFile(file, "x");
    await expect(new LocalDirTarget(file).list()).rejects.toThrow(/ENOTDIR/);
  });
});

describe("S3Target", () => {
  const config: S3TargetConfig = {
    region: "auto",
    bucket: "home",
    accessKeyId: "k",
    secretAccessKey: "s",
    prefix: "arcula/",
  };

  it("puts the file under the prefix", async () => {
    const send = jest.fn().mockResolvedValue({});
    const target = new S3Target(config, { send } as unknown as S3Client);
    expect(await target.write("arcula-1.json.gz.enc", Buffer.from("x"))).toBe(
      "s3://home/arcula/arcula-1.json.gz.enc",
    );
    const command = send.mock.calls[0][0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: "home",
      Key: "arcula/arcula-1.json.gz.enc",
      ContentType: "application/octet-stream",
    });
  });

  it("lists snapshot names across pages, without the prefix, oldest first", async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce({
        Contents: [{ Key: "arcula/arcula-2.json.gz" }, { Key: "arcula/readme.txt" }],
        IsTruncated: true,
        NextContinuationToken: "next",
      })
      .mockResolvedValueOnce({ Contents: [{ Key: "arcula/arcula-1.json.gz" }, {}] });
    const target = new S3Target(config, { send } as unknown as S3Client);
    expect(await target.list()).toEqual(["arcula-1.json.gz", "arcula-2.json.gz"]);
    expect((send.mock.calls[1][0] as ListObjectsV2Command).input.ContinuationToken).toBe("next");
  });

  it("deletes the named files in one request, and nothing for an empty list", async () => {
    const send = jest.fn().mockResolvedValue({});
    const target = new S3Target(config, { send } as unknown as S3Client);
    await target.remove([]);
    expect(send).not.toHaveBeenCalled();
    await target.remove(["arcula-1.json.gz"]);
    expect((send.mock.calls[0][0] as DeleteObjectsCommand).input.Delete).toEqual({
      Objects: [{ Key: "arcula/arcula-1.json.gz" }],
    });
  });
});

describe("targetsFromEnv", () => {
  const env = (values: Record<string, string>) => (key: string) => values[key];

  it("has no target by default", () => {
    expect(targetsFromEnv(env({}))).toEqual([]);
  });

  it("adds the local folder and the S3 bucket when each is complete", () => {
    const targets = targetsFromEnv(
      env({
        BACKUP_DIR: "/backups",
        BACKUP_S3_BUCKET: "b",
        BACKUP_S3_ACCESS_KEY_ID: "k",
        BACKUP_S3_SECRET_ACCESS_KEY: "s",
        BACKUP_S3_PREFIX: "home",
      }),
    );
    expect(targets.map((t) => t.name)).toEqual(["local", "s3"]);
  });

  it("ignores an S3 setup without its keys", () => {
    expect(targetsFromEnv(env({ BACKUP_S3_BUCKET: "b" }))).toEqual([]);
  });
});

describe("parseRetention", () => {
  it("defaults to 30 and accepts positive integers only", () => {
    expect(parseRetention(undefined)).toBe(30);
    expect(parseRetention("7")).toBe(7);
    expect(parseRetention("0")).toBe(30);
    expect(parseRetention("2.5")).toBe(30);
    expect(parseRetention("x")).toBe(30);
  });
});
