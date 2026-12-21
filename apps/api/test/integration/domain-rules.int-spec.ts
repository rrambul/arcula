import { resetDatabase } from "./database";
import { bootHttpApp, client, closeHttpApp, setupAdmin } from "./http-app";

/**
 * An entity that refuses a change (ADR 0007) throws DomainRuleViolation, which
 * knows nothing about HTTP. Over the real AppModule it still answers 400 with
 * the rule's message, the same response the use cases gave when they checked
 * the rules themselves.
 */

beforeAll(bootHttpApp);
beforeEach(resetDatabase);
afterAll(closeHttpApp);

it("answers a rule the entity refuses as 400 with its message", async () => {
  const { accessToken } = await setupAdmin();
  const api = client();
  const auth = { Authorization: `Bearer ${accessToken}` };

  const category = await api.post("/categories").set(auth).send({ name: "Casa", type: "EXPENSE" });
  expect(category.status).toBe(201);

  const purchase = await api.post("/installment-purchases").set(auth).send({
    categoryId: category.body.id,
    title: "Sofá",
    totalAmount: 300,
    numInstallments: 3,
    firstInstallmentDate: "2026-01-31",
    isPlanned: true,
  });
  expect(purchase.status).toBe(201);

  const paid = await api
    .patch(`/installment-purchases/${purchase.body.id}/transactions`)
    .set(auth)
    .send({ patch: { status: "PAID" } });
  expect(paid.status).toBe(400);
  expect(paid.body).toMatchObject({
    statusCode: 400,
    error: "Bad Request",
    message: "This purchase hasn't been confirmed yet, so its installments can't be marked paid",
  });

  expect(
    (await api.post(`/installment-purchases/${purchase.body.id}/confirm`).set(auth).send({}))
      .status,
  ).toBe(201);
  const again = await api
    .post(`/installment-purchases/${purchase.body.id}/confirm`)
    .set(auth)
    .send({});
  expect(again.status).toBe(400);
  expect(again.body.message).toBe("This purchase is already confirmed");
});
