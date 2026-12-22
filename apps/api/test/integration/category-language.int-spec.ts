import { prisma, resetDatabase } from "./database";
import { bootHttpApp, client, closeHttpApp, setupAdmin } from "./http-app";

/**
 * The categories the app named (starters never renamed, the ledger's system
 * categories) follow the language the user reads the app in: GET
 * /categories?locale= renames them in the database, so every other read
 * (summaries, the assistant, exports) gets the same names.
 */

beforeAll(bootHttpApp);
beforeEach(resetDatabase);
afterAll(closeHttpApp);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const names = (body: { name: string }[]) => body.map((c) => c.name).sort();

it("seeds starters in the app's language, then renames the untouched ones into another", async () => {
  const { accessToken } = await setupAdmin();
  const auth = bearer(accessToken);

  // The browser says English, the app is read in Portuguese: Portuguese wins.
  const seeded = await client()
    .get("/categories?locale=pt-BR")
    .set(auth)
    .set("Accept-Language", "en-US");
  expect(seeded.status).toBe(200);
  expect(names(seeded.body)).toContain("Alimentação");
  expect(names(seeded.body)).not.toContain("Food");

  const userId = (seeded.body as { userId: string }[])[0]!.userId;
  // A system category the ledger made in Portuguese, and one the user renamed.
  await prisma.category.create({ data: { userId, name: "Cofrinhos", type: "EXPENSE" } });
  const housing = (seeded.body as { id: string; name: string }[]).find(
    (c) => c.name === "Moradia",
  )!;
  const renamed = await client()
    .patch(`/categories/${housing.id}`)
    .set(auth)
    .send({ name: "Aluguel" });
  expect(renamed.status).toBe(200);

  const english = await client().get("/categories?locale=en").set(auth);
  expect(names(english.body)).toEqual(
    expect.arrayContaining(["Food", "Salary", "Goals", "Aluguel"]),
  );
  expect(names(english.body)).not.toContain("Alimentação");
  expect(names(english.body)).not.toContain("Cofrinhos");
  // Written, not only shown: every other read sees the same name.
  expect(await prisma.category.count({ where: { userId, name: "Food" } })).toBe(1);
  expect(
    (await prisma.category.findUniqueOrThrow({ where: { id: housing.id } })).starterKey,
  ).toBeNull();

  // The system category is still the ledger's: renamed, it is found again.
  const fundsCategory = await prisma.category.findFirstOrThrow({
    where: { userId, name: "Goals" },
  });
  expect(fundsCategory.type).toBe("EXPENSE");
});

it("renames nothing without ?locale=, and never another user's categories", async () => {
  const { accessToken } = await setupAdmin();
  await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
  const bia = await client()
    .post("/auth/signup")
    .send({ email: "bia@home.test", password: "long enough pw", displayName: "Bia" });
  expect(bia.status).toBe(201);

  await client()
    .get("/categories?locale=pt-BR")
    .set(bearer(bia.body.accessToken as string));
  await client().get("/categories?locale=pt-BR").set(bearer(accessToken));

  const plain = await client()
    .get("/categories")
    .set(bearer(accessToken))
    .set("Accept-Language", "en-US");
  expect(names(plain.body)).toContain("Alimentação");

  await client().get("/categories?locale=en").set(bearer(accessToken));
  const biaId = bia.body.user.id as string;
  expect(await prisma.category.count({ where: { userId: biaId, name: "Alimentação" } })).toBe(1);
  expect(await prisma.category.count({ where: { userId: biaId, name: "Food" } })).toBe(0);
});
