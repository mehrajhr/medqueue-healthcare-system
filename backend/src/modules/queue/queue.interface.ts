export interface QueueActionActor {
  id: string;
  role: "ADMIN" | "RECEPTIONIST" | "DOCTOR";
  branchId: string | null;
}
