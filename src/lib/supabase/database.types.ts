export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      booking_requests: {
        Row: {
          alternative_table_type_id: string | null
          arrival_time: string | null
          contact_name: string
          contact_phone: string
          created_at: string
          event_id: string
          expires_at: string | null
          guests: number
          id: string
          notes: string | null
          promoter_id: string | null
          promoter_message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["booking_status"]
          table_type_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alternative_table_type_id?: string | null
          arrival_time?: string | null
          contact_name: string
          contact_phone: string
          created_at?: string
          event_id: string
          expires_at?: string | null
          guests: number
          id?: string
          notes?: string | null
          promoter_id?: string | null
          promoter_message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          table_type_id: string
          user_id: string
        }
        Update: {
          alternative_table_type_id?: string | null
          arrival_time?: string | null
          contact_name?: string
          contact_phone?: string
          created_at?: string
          event_id?: string
          expires_at?: string | null
          guests?: number
          id?: string
          notes?: string | null
          promoter_id?: string | null
          promoter_message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          table_type_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_alternative_table_type_id_fkey"
            columns: ["alternative_table_type_id"]
            isOneToOne: false
            referencedRelation: "table_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "promoters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_table_type_id_fkey"
            columns: ["table_type_id"]
            isOneToOne: false
            referencedRelation: "table_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_usage: {
        Row: {
          day: string
          messages: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          messages?: number
          user_id: string
        }
        Update: {
          day?: string
          messages?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          dress_code: string | null
          ends_at: string
          genres: string[]
          id: string
          lineup: string | null
          name: string
          photo_url: string | null
          published: boolean
          starts_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dress_code?: string | null
          ends_at: string
          genres?: string[]
          id?: string
          lineup?: string | null
          name: string
          photo_url?: string | null
          published?: boolean
          starts_at: string
          venue_id: string
        }
        Update: {
          created_at?: string
          dress_code?: string | null
          ends_at?: string
          genres?: string[]
          id?: string
          lineup?: string | null
          name?: string
          photo_url?: string | null
          published?: boolean
          starts_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          area: string
          created_at: string
          guests: number | null
          id: string
          kind: string
          night_date: string | null
          night_name: string | null
          read_at: string | null
          request_id: string
          status: string
          user_id: string
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          guests?: number | null
          id?: string
          kind: string
          night_date?: string | null
          night_name?: string | null
          read_at?: string | null
          request_id: string
          status: string
          user_id: string
          venue_name?: string | null
        }
        Update: {
          area?: string
          created_at?: string
          guests?: number | null
          id?: string
          kind?: string
          night_date?: string | null
          night_name?: string | null
          read_at?: string | null
          request_id?: string
          status?: string
          user_id?: string
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          birth_date: string | null
          created_at: string
          full_name: string | null
          id: string
          is_admin: boolean
          locale: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          is_admin?: boolean
          locale?: string
          phone?: string | null
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_admin?: boolean
          locale?: string
          phone?: string | null
        }
        Relationships: []
      }
      promoters: {
        Row: {
          created_at: string
          display_name: string
          id: string
          phone: string | null
          profile_id: string
          status: Database["public"]["Enums"]["approval_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          phone?: string | null
          profile_id: string
          status?: Database["public"]["Enums"]["approval_status"]
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          phone?: string | null
          profile_id?: string
          status?: Database["public"]["Enums"]["approval_status"]
        }
        Relationships: [
          {
            foreignKeyName: "promoters_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      table_inquiries: {
        Row: {
          arrival_time: string | null
          budget_cents: number | null
          contact_name: string
          contact_phone: string
          created_at: string
          expires_at: string | null
          guests: number
          id: string
          night_date: string
          notes: string | null
          offer_message: string | null
          offer_price_cents: number | null
          promoter_id: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["inquiry_status"]
          user_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          arrival_time?: string | null
          budget_cents?: number | null
          contact_name: string
          contact_phone: string
          created_at?: string
          expires_at?: string | null
          guests: number
          id?: string
          night_date: string
          notes?: string | null
          offer_message?: string | null
          offer_price_cents?: number | null
          promoter_id?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
          user_id: string
          venue_id: string
        }
        Update: {
          arrival_time?: string | null
          budget_cents?: number | null
          contact_name?: string
          contact_phone?: string
          created_at?: string
          expires_at?: string | null
          guests?: number
          id?: string
          night_date?: string
          notes?: string | null
          offer_message?: string | null
          offer_price_cents?: number | null
          promoter_id?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
          user_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_inquiries_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "promoters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_inquiries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_inquiries_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      table_types: {
        Row: {
          created_at: string
          event_id: string
          id: string
          includes: string | null
          max_guests: number
          min_guests: number
          min_spend_cents: number
          name: string
          price_cents: number
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          includes?: string | null
          max_guests: number
          min_guests: number
          min_spend_cents?: number
          name: string
          price_cents: number
          quantity: number
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          includes?: string | null
          max_guests?: number
          min_guests?: number
          min_spend_cents?: number
          name?: string
          price_cents?: number
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "table_types_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_promoters: {
        Row: {
          active: boolean
          created_at: string
          promoter_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          promoter_id: string
          venue_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          promoter_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_promoters_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "promoters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_promoters_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          address: string | null
          created_at: string
          description: NonNullable<Json>
          district: string | null
          genres: string[]
          id: string
          instagram: string | null
          min_age: number
          name: string
          owner_id: string | null
          photo_url: string | null
          status: Database["public"]["Enums"]["approval_status"]
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          description?: NonNullable<Json>
          district?: string | null
          genres?: string[]
          id?: string
          instagram?: string | null
          min_age?: number
          name: string
          owner_id?: string | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          website?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          description?: NonNullable<Json>
          district?: string | null
          genres?: string[]
          id?: string
          instagram?: string | null
          min_age?: number
          name?: string
          owner_id?: string | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venues_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_venue: { Args: { target: string }; Returns: boolean }
      consume_chat_quota: { Args: Record<PropertyKey, never>; Returns: boolean }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      event_is_public: { Args: { target: string }; Returns: boolean }
      expire_overdue_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      inquiry_night_start: { Args: { night: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      my_promoter_id: { Args: Record<PropertyKey, never>; Returns: string }
      owns_venue: { Args: { target: string }; Returns: boolean }
      remove_push_subscriptions: {
        Args: { endpoints: string[]; secret: string }
        Returns: number
      }
      respond_to_booking: {
        Args: {
          action: string
          alternative?: string
          message?: string
          request_id: string
        }
        Returns: {
          alternative_table_type_id: string | null
          arrival_time: string | null
          contact_name: string
          contact_phone: string
          created_at: string
          event_id: string
          expires_at: string | null
          guests: number
          id: string
          notes: string | null
          promoter_id: string | null
          promoter_message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["booking_status"]
          table_type_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      respond_to_inquiry: {
        Args: {
          action: string
          inquiry_id: string
          message?: string
          price_cents?: number
        }
        Returns: {
          arrival_time: string | null
          budget_cents: number | null
          contact_name: string
          contact_phone: string
          created_at: string
          expires_at: string | null
          guests: number
          id: string
          night_date: string
          notes: string | null
          offer_message: string | null
          offer_price_cents: number | null
          promoter_id: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["inquiry_status"]
          user_id: string
          venue_id: string
        }
        SetofOptions: {
          from: "*"
          to: "table_inquiries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tables_available: { Args: { target: string }; Returns: number }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      update_my_booking: {
        Args: { action: string; request_id: string }
        Returns: {
          alternative_table_type_id: string | null
          arrival_time: string | null
          contact_name: string
          contact_phone: string
          created_at: string
          event_id: string
          expires_at: string | null
          guests: number
          id: string
          notes: string | null
          promoter_id: string | null
          promoter_message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["booking_status"]
          table_type_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_my_inquiry: {
        Args: { action: string; inquiry_id: string }
        Returns: {
          arrival_time: string | null
          budget_cents: number | null
          contact_name: string
          contact_phone: string
          created_at: string
          expires_at: string | null
          guests: number
          id: string
          night_date: string
          notes: string | null
          offer_message: string | null
          offer_price_cents: number | null
          promoter_id: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["inquiry_status"]
          user_id: string
          venue_id: string
        }
        SetofOptions: {
          from: "*"
          to: "table_inquiries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      venue_of_event: { Args: { target: string }; Returns: string }
      works_for_venue: { Args: { target: string }; Returns: boolean }
    }
    Enums: {
      approval_status: "pending" | "approved" | "rejected"
      booking_status:
        | "pending"
        | "confirmed"
        | "rejected"
        | "alternative_proposed"
        | "accepted"
        | "cancelled"
        | "expired"
      inquiry_status:
        | "pending"
        | "offered"
        | "accepted"
        | "rejected"
        | "cancelled"
        | "expired"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      approval_status: ["pending", "approved", "rejected"],
      booking_status: [
        "pending",
        "confirmed",
        "rejected",
        "alternative_proposed",
        "accepted",
        "cancelled",
        "expired",
      ],
      inquiry_status: [
        "pending",
        "offered",
        "accepted",
        "rejected",
        "cancelled",
        "expired",
      ],
    },
  },
} as const

