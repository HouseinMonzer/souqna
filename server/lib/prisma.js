const { PrismaClient } = require('@prisma/client')

// Neon can take a few seconds per query while it wakes up; Prisma's 5s
// transaction default is too tight for checkout.
const prisma = new PrismaClient({ transactionOptions: { maxWait: 10_000, timeout: 30_000 } })

module.exports = { prisma }
