import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Simple query to wake up Neon
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, message: 'Neon keep-alive ping successful' });
  } catch (error) {
    console.error('Keep-alive ping failed:', error);
    return NextResponse.json({ ok: false, error: 'Keep-alive ping failed' }, { status: 500 });
  }
}