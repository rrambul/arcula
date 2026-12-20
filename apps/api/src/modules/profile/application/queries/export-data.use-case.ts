import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../../infrastructure/prisma/prisma.service";

@Injectable()
export class ExportDataUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: userId },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    const [
      categories,
      transactions,
      creditCards,
      installmentPurchases,
      investments,
      funds,
      purchaseWishlist,
    ] = await Promise.all([
      this.prisma.category.findMany({ where: { userId } }),
      this.prisma.transaction.findMany({
        where: { userId },
        orderBy: { date: "desc" },
      }),
      this.prisma.creditCard.findMany({ where: { userId } }),
      this.prisma.installmentPurchase.findMany({ where: { userId } }),
      this.prisma.investment.findMany({ where: { userId } }),
      this.prisma.fund.findMany({ where: { userId } }),
      this.prisma.purchaseWishlistItem.findMany({ where: { userId } }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      profile: {
        displayName: profile.displayName,
        currency: profile.currency,
        createdAt: profile.createdAt,
      },
      categories: categories.map((c) => ({
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
      })),
      transactions: transactions.map((t) => ({
        title: t.title,
        description: t.description,
        amount: Number(t.amount),
        date: t.date,
        type: t.type,
        status: t.status,
      })),
      creditCards: creditCards.map((cc) => ({
        name: cc.name,
        brand: cc.brand,
        creditLimit: Number(cc.creditLimit),
        closingDay: cc.closingDay,
        dueDay: cc.dueDay,
      })),
      installmentPurchases: installmentPurchases.map((ip) => ({
        title: ip.title,
        description: ip.description,
        totalAmount: Number(ip.totalAmount),
        numInstallments: ip.numInstallments,
        firstInstallmentDate: ip.firstInstallmentDate,
      })),
      investments: investments.map((inv) => ({
        name: inv.name,
        type: inv.type,
        amount: Number(inv.amount),
        date: inv.date,
        isPlanned: inv.isPlanned,
        notes: inv.notes,
      })),
      funds: funds.map((f) => ({
        name: f.name,
        description: f.description,
        amount: Number(f.amount),
        date: f.date,
        isPlanned: f.isPlanned,
      })),
      purchaseWishlist: purchaseWishlist.map((pw) => ({
        title: pw.title,
        description: pw.description,
        price: Number(pw.price),
        plannedDate: pw.plannedDate,
        category: pw.category,
        purchased: pw.purchased,
      })),
    };
  }
}
