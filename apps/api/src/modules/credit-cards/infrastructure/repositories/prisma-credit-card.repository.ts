import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { ICreditCardRepository } from "../../domain/repositories/credit-card.repository.interface";
import type { CreditCardEntity } from "../../domain/entities/credit-card.entity";
import { CreditCardMapper } from "../mappers/credit-card.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaCreditCardRepository implements ICreditCardRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<CreditCardEntity[]> {
    const records = await this.uow.client.creditCard.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    });
    return records.map(CreditCardMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<CreditCardEntity | null> {
    const record = await this.uow.client.creditCard.findFirst({
      where: { id, userId },
    });
    return record ? CreditCardMapper.toDomain(record) : null;
  }

  async create(data: {
    userId: string;
    name: string;
    brand: string | null;
    creditLimit: number;
    closingDay: number;
    dueDay: number;
    color: string | null;
    icon: string | null;
  }): Promise<CreditCardEntity> {
    const record = await this.uow.client.creditCard.create({ data });
    return CreditCardMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      brand: string | null;
      creditLimit: number;
      closingDay: number;
      dueDay: number;
      color: string | null;
      icon: string | null;
    }>,
  ): Promise<CreditCardEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.creditCard.update({
        where: { id, userId },
        data,
      }),
    );
    return record && CreditCardMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.creditCard.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }
}
