import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "./zod-validation.pipe";

describe("ZodValidationPipe", () => {
  const schema = z.object({
    name: z.string().min(1, "Name is required"),
    age: z.number().positive("Age must be positive"),
  });

  let pipe: ZodValidationPipe<z.infer<typeof schema>>;

  beforeEach(() => {
    pipe = new ZodValidationPipe(schema);
  });

  it("returns parsed data for valid input", () => {
    const result = pipe.transform({ name: "John", age: 25 });
    expect(result).toEqual({ name: "John", age: 25 });
  });

  it("throws BadRequestException for invalid input", () => {
    expect(() => pipe.transform({ name: "", age: -1 })).toThrow(BadRequestException);
  });

  it("includes formatted errors in exception response", () => {
    try {
      pipe.transform({ name: "", age: -1 });
    } catch (e: any) {
      const response = e.getResponse();
      expect(response.message).toBe("Validation failed");
      expect(response.errors.name).toContain("Name is required");
      expect(response.errors.age).toContain("Age must be positive");
    }
  });

  it("handles nested path in error formatting", () => {
    const nestedSchema = z.object({
      address: z.object({
        city: z.string().min(1, "City is required"),
      }),
    });
    const nestedPipe = new ZodValidationPipe(nestedSchema);

    try {
      nestedPipe.transform({ address: { city: "" } });
    } catch (e: any) {
      const response = e.getResponse();
      expect(response.errors["address.city"]).toContain("City is required");
    }
  });

  it('uses "root" path for top-level refinement errors', () => {
    const refinedSchema = z.string().min(5, "Too short");
    const refinedPipe = new ZodValidationPipe(refinedSchema);

    try {
      refinedPipe.transform("hi");
    } catch (e: any) {
      const response = e.getResponse();
      expect(response.errors.root).toContain("Too short");
    }
  });
});
