export type Role = 'teacher' | 'admin' | 'secondary_admin' | 'super_admin';

export interface Teacher {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string | null;
  phone: string | null;
  address: string | null;
  subject: string | null;
  subjects: string | null;
  streams: string | null;
  class_name: string | null;
  avatar_url: string | null;
  face_photo_url: string | null;
  profile_photo_url: string | null;
  dashboard_picture_url?: string | null;
  attendance_face_url?: string | null;
  first_name?: string | null;
  surname?: string | null;
  face_descriptor: number[] | null;
  is_disabled?: boolean | null;
  disabled_at?: string | null;
  disabled_reason?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface Admin {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string | null;
  first_name?: string | null;
  surname?: string | null;
  phone?: string | null;
  location?: string | null;
  profile_picture_url?: string | null;
  role: string | null;
  is_super_admin: boolean | null;
  avatar_url: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface TeacherAttendance {
  id: string;
  teacher_id: string;
  user_id: string;
  teacher_name: string | null;
  teacher_email: string | null;
  date: string;
  sign_in_time: string | null;
  sign_out_time: string | null;
  sign_in_lat: number | null;
  sign_in_lng: number | null;
  sign_in_distance_meters: number | null;
  sign_out_lat: number | null;
  sign_out_lng: number | null;
  sign_out_distance_meters: number | null;
  status: string;
  is_late: boolean;
  late_minutes: number;
  face_match_score: number | null;
  face_snapshot_url: string | null;
  sign_in_photo_url?: string | null;
  sign_out_photo_url?: string | null;
  sign_in_inside_school?: boolean | null;
  sign_out_inside_school?: boolean | null;
  device_info?: string | null;
  note: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  teacher_id: string | null;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'late' | 'error';
  is_read: boolean;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface SchoolSettings {
  school_name_full: string;
  school_lat: number | null;
  school_lng: number | null;
  school_radius_meters: number;
  late_time: string; // HH:MM
  school_address: string;
  allow_teacher_signup: boolean;
  geofence_enabled: boolean;
}

export interface Profile {
  role: Role;
  full_name: string | null;
  first_name?: string | null;
  surname?: string | null;
  avatar_url: string | null;
}
