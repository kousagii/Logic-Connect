export interface Database {
  public: {
    Tables: {
      challenge_attempts: {
        Row: { id: string; user_id: string; challenge_id: string; correct: boolean; created_at: string };
        Insert: { id: string; user_id: string; challenge_id: string; correct: boolean; created_at: string };
        Update: { id?: string; user_id?: string; challenge_id?: string; correct?: boolean; created_at?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
