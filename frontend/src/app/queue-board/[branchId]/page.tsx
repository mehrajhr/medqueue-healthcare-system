import { QueueBoard } from '@/components/queue/QueueBoard';
export default async function BranchQueueBoardPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = await params;
  return <QueueBoard branchId={branchId} />;
}
