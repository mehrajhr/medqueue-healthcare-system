export interface DoctorListQuery { branchId?: string; department?: string }
export interface CreateDoctorInput { name: string; email: string; password: string; phone?: string; branchId: string; department: string; specialty: string; slotDuration?: number }
export interface EmergencyInput { type: 'DELAYED' | 'LEAVE' | 'NONE'; message?: string }
