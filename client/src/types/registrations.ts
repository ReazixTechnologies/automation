export interface RegistrationRequest {
  id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'TEACHER';
  submittedAt: string;
  student: {
    prn: string;
    rollNumber: string;
    mobile: string;
    department: string;
    course: string;
    year: string;
    division: string;
  } | null;
  warnings: string[];
}
