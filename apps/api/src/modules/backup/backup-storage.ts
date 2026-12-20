import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { isSnapshotName } from "./snapshot-crypto";

/** Somewhere a snapshot file can go. */
export interface BackupTarget {
  /** For log lines: "local" or "s3". */
  readonly name: string;
  write(fileName: string, body: Buffer): Promise<string>;
  /** Snapshot file names, oldest first (the names sort by their timestamp). */
  list(): Promise<string[]>;
  remove(fileNames: string[]): Promise<void>;
}

/** A folder on the server, normally a Docker volume (`BACKUP_DIR`). */
export class LocalDirTarget implements BackupTarget {
  readonly name = "local";

  constructor(private readonly dir: string) {}

  async write(fileName: string, body: Buffer): Promise<string> {
    await mkdir(this.dir, { recursive: true });
    const path = join(this.dir, fileName);
    // "wx": never overwrite an older snapshot with the same name.
    await writeFile(path, body, { flag: "wx", mode: 0o600 });
    return path;
  }

  async list(): Promise<string[]> {
    try {
      return (await readdir(this.dir)).filter(isSnapshotName).sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async remove(fileNames: string[]): Promise<void> {
    await Promise.all(fileNames.map((name) => rm(join(this.dir, name), { force: true })));
  }
}

export interface S3TargetConfig {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** A key prefix inside the bucket, such as "arcula/". */
  prefix: string;
}

/** Any S3-compatible service: MinIO, Backblaze B2, Cloudflare R2 or AWS S3. */
export class S3Target implements BackupTarget {
  readonly name = "s3";

  constructor(
    private readonly config: S3TargetConfig,
    private readonly client: S3Client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      // MinIO and most self-hosted services need path-style URLs.
      forcePathStyle: Boolean(config.endpoint),
    }),
  ) {}

  async write(fileName: string, body: Buffer): Promise<string> {
    const key = `${this.config.prefix}${fileName}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: fileName.endsWith(".enc") ? "application/octet-stream" : "application/gzip",
      }),
    );
    return `s3://${this.config.bucket}/${key}`;
  }

  async list(): Promise<string[]> {
    const names: string[] = [];
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.config.bucket,
          Prefix: this.config.prefix,
          ContinuationToken: token,
        }),
      );
      for (const object of page.Contents ?? []) {
        const name = object.Key?.slice(this.config.prefix.length);
        if (name && isSnapshotName(name)) names.push(name);
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return names.sort();
  }

  async remove(fileNames: string[]): Promise<void> {
    if (fileNames.length === 0) return;
    await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.config.bucket,
        Delete: { Objects: fileNames.map((name) => ({ Key: `${this.config.prefix}${name}` })) },
      }),
    );
  }
}

/** Reads the backup targets from the environment: none, one or both. */
export function targetsFromEnv(get: (key: string) => string | undefined): BackupTarget[] {
  const targets: BackupTarget[] = [];
  const dir = get("BACKUP_DIR")?.trim();
  if (dir) targets.push(new LocalDirTarget(dir));

  const bucket = get("BACKUP_S3_BUCKET")?.trim();
  const accessKeyId = get("BACKUP_S3_ACCESS_KEY_ID")?.trim();
  const secretAccessKey = get("BACKUP_S3_SECRET_ACCESS_KEY")?.trim();
  if (bucket && accessKeyId && secretAccessKey) {
    const prefix = get("BACKUP_S3_PREFIX")?.trim() ?? "";
    targets.push(
      new S3Target({
        endpoint: get("BACKUP_S3_ENDPOINT")?.trim() || undefined,
        region: get("BACKUP_S3_REGION")?.trim() || "us-east-1",
        bucket,
        accessKeyId,
        secretAccessKey,
        prefix: prefix && !prefix.endsWith("/") ? `${prefix}/` : prefix,
      }),
    );
  }
  return targets;
}

/** `BACKUP_RETENTION`: how many snapshots each target keeps. Default 30, at least 1. */
export function parseRetention(raw: string | undefined): number {
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 ? value : 30;
}
