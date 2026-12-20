-- Phase 1.3 — expanded asset classes for the Brazilian investor:
-- FIIs, ETFs, crypto, poupança, previdência and COE join the existing types.
ALTER TYPE "InvestmentType" ADD VALUE 'FII';
ALTER TYPE "InvestmentType" ADD VALUE 'ETF';
ALTER TYPE "InvestmentType" ADD VALUE 'CRYPTO';
ALTER TYPE "InvestmentType" ADD VALUE 'POUPANCA';
ALTER TYPE "InvestmentType" ADD VALUE 'PREVIDENCIA';
ALTER TYPE "InvestmentType" ADD VALUE 'COE';
