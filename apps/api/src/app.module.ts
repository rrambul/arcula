import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerModule } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { SentryModule } from "@sentry/nestjs/setup";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { UnitOfWorkModule } from "./infrastructure/unit-of-work/unit-of-work.module";
import { LoggingModule } from "./infrastructure/logging/logging.module";
import { AuthModule } from "./infrastructure/auth/auth.module";
import { UserThrottlerGuard } from "./infrastructure/throttling/user-throttler.guard";
import { HealthModule } from "./modules/health/health.module";
import { CategoriesModule } from "./modules/categories/categories.module";
import { TransactionsModule } from "./modules/transactions/transactions.module";
import { CreditCardsModule } from "./modules/credit-cards/credit-cards.module";
import { InstallmentsModule } from "./modules/installments/installments.module";
import { InvestmentsModule } from "./modules/investments/investments.module";
import { FundsModule } from "./modules/funds/funds.module";
import { SummaryModule } from "./modules/summary/summary.module";
import { PurchaseWishlistModule } from "./modules/purchase-wishlist/purchase-wishlist.module";
import { PurchaseListsModule } from "./modules/purchase-lists/purchase-lists.module";
import { ProfileModule } from "./modules/profile/profile.module";
import { BudgetGroupsModule } from "./modules/budget-groups/budget-groups.module";
import { InsightsModule } from "./modules/insights/insights.module";
import { CategorizeModule } from "./modules/categorize/categorize.module";
import { HealthScoreModule } from "./modules/health-score/health-score.module";
import { BudgetRecommendationsModule } from "./modules/budget-recommendations/budget-recommendations.module";
import { AnomaliesModule } from "./modules/anomalies/anomalies.module";
import { ChatModule } from "./modules/chat/chat.module";
import { CashflowModule } from "./modules/cashflow/cashflow.module";
import { CommitmentsModule } from "./modules/commitments/commitments.module";
import { AllowanceModule } from "./modules/allowance/allowance.module";
import { ReviewModule } from "./modules/review/review.module";
import { ReceiptsModule } from "./modules/receipts/receipts.module";
import { ImportModule } from "./modules/import/import.module";
import { FeedbackModule } from "./modules/feedback/feedback.module";
import { BackupModule } from "./modules/backup/backup.module";
import { GoogleDriveModule } from "./modules/google-drive/google-drive.module";

@Module({
  imports: [
    SentryModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        name: "short",
        ttl: 1000,
        limit: 10,
      },
      {
        name: "medium",
        ttl: 60000,
        limit: 100,
      },
    ]),
    LoggingModule,
    PrismaModule,
    UnitOfWorkModule,
    AuthModule,
    HealthModule,
    CategoriesModule,
    TransactionsModule,
    CreditCardsModule,
    InstallmentsModule,
    InvestmentsModule,
    FundsModule,
    PurchaseWishlistModule,
    PurchaseListsModule,
    ProfileModule,
    BudgetGroupsModule,
    SummaryModule,
    InsightsModule,
    CategorizeModule,
    HealthScoreModule,
    BudgetRecommendationsModule,
    AnomaliesModule,
    ChatModule,
    CashflowModule,
    CommitmentsModule,
    AllowanceModule,
    ReviewModule,
    ReceiptsModule,
    ImportModule,
    FeedbackModule,
    BackupModule,
    GoogleDriveModule,
  ],
  providers: [
    {
      // Keyed by caller (hashed bearer token), not by IP — see the guard.
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
  ],
})
export class AppModule {}
