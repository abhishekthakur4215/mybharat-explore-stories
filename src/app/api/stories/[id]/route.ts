import { NextResponse } from 'next/server';

import { getStoryDetailContent } from '@/lib/api/blogs';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const content = await getStoryDetailContent(id);

  if (!content) {
    return NextResponse.json({ message: 'Story not found' }, { status: 404 });
  }

  return NextResponse.json(content);
}
