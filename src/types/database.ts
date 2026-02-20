export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          line_user_id: string;
          display_name: string | null;
          picture_url: string | null;
          status_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          line_user_id: string;
          display_name?: string | null;
          picture_url?: string | null;
          status_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          line_user_id?: string;
          display_name?: string | null;
          picture_url?: string | null;
          status_message?: string | null;
          updated_at?: string;
        };
      };
      care_receivers: {
        Row: {
          id: string;
          user_id: string;
          age: number | null;
          gender: "male" | "female" | "other" | "unknown" | null;
          care_level:
            | "support1"
            | "support2"
            | "care1"
            | "care2"
            | "care3"
            | "care4"
            | "care5"
            | null;
          dementia_level: "none" | "mild" | "moderate" | "severe" | null;
          required_medical_care: Json;
          mobility_level:
            | "independent"
            | "cane"
            | "walker"
            | "wheelchair"
            | "bedridden"
            | null;
          adl_score: number | null;
          preferred_prefecture: string | null;
          preferred_city: string | null;
          monthly_budget_min: number | null;
          monthly_budget_max: number | null;
          move_in_timing:
            | "urgent"
            | "within_1month"
            | "within_3months"
            | "within_6months"
            | "undecided"
            | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          age?: number | null;
          gender?: "male" | "female" | "other" | "unknown" | null;
          care_level?:
            | "support1"
            | "support2"
            | "care1"
            | "care2"
            | "care3"
            | "care4"
            | "care5"
            | null;
          dementia_level?: "none" | "mild" | "moderate" | "severe" | null;
          required_medical_care?: Json;
          mobility_level?:
            | "independent"
            | "cane"
            | "walker"
            | "wheelchair"
            | "bedridden"
            | null;
          adl_score?: number | null;
          preferred_prefecture?: string | null;
          preferred_city?: string | null;
          monthly_budget_min?: number | null;
          monthly_budget_max?: number | null;
          move_in_timing?:
            | "urgent"
            | "within_1month"
            | "within_3months"
            | "within_6months"
            | "undecided"
            | null;
          notes?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["care_receivers"]["Insert"]>;
      };
      facilities: {
        Row: {
          id: string;
          name: string;
          facility_type: string;
          prefecture: string;
          city: string;
          address: string;
          monthly_fee_min: number | null;
          monthly_fee_max: number | null;
          initial_cost_min: number | null;
          initial_cost_max: number | null;
          vacancy_status: string;
          supported_medical_care: Json;
          accepted_care_levels: Json;
          features: Json;
          phone: string | null;
          website_url: string | null;
          image_urls: Json;
          description: string | null;
          rating: number | null;
          review_count: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          facility_type: string;
          prefecture: string;
          city: string;
          address: string;
          monthly_fee_min?: number | null;
          monthly_fee_max?: number | null;
          initial_cost_min?: number | null;
          initial_cost_max?: number | null;
          vacancy_status?: string;
          supported_medical_care?: Json;
          accepted_care_levels?: Json;
          features?: Json;
          phone?: string | null;
          website_url?: string | null;
          image_urls?: Json;
          description?: string | null;
          rating?: number | null;
          review_count?: number;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["facilities"]["Insert"]>;
      };
      chat_logs: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: never;
      };
      matches: {
        Row: {
          id: string;
          user_id: string;
          facility_id: string;
          care_receiver_id: string | null;
          status: string;
          tour_date: string | null;
          tour_notes: string | null;
          match_score: number | null;
          match_reason: string | null;
          staff_name: string | null;
          staff_contact: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          facility_id: string;
          care_receiver_id?: string | null;
          status?: string;
          tour_date?: string | null;
          tour_notes?: string | null;
          match_score?: number | null;
          match_reason?: string | null;
          staff_name?: string | null;
          staff_contact?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["matches"]["Insert"]>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
};

export type User = Database["public"]["Tables"]["users"]["Row"];
export type CareReceiver = Database["public"]["Tables"]["care_receivers"]["Row"];
export type Facility = Database["public"]["Tables"]["facilities"]["Row"];
export type ChatLog = Database["public"]["Tables"]["chat_logs"]["Row"];
export type Match = Database["public"]["Tables"]["matches"]["Row"];
