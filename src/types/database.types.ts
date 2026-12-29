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
      advocate_activities: {
        Row: {
          advocate_id: string
          advocate_name: string
          category: string
          created_at: string
          description: string
          id: string
          matter_reference: string
          owner_uid: string
          title: string
        }
        ComputedFields: never
        Insert: {
          advocate_id: string
          advocate_name?: string
          category: string
          created_at?: string
          description: string
          id: string
          matter_reference?: string
          owner_uid: string
          title: string
        }
        Update: {
          advocate_id?: string
          advocate_name?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          matter_reference?: string
          owner_uid?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_activities_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "advocate_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_activities_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_court_dates: {
        Row: {
          advocate_id: string
          advocate_name: string
          case_title: string
          court_forum: string
          court_room: string
          created_at: string
          hearing_date: string
          hearing_time: string
          hearing_type: string
          id: string
          matter_id: string | null
          matter_reference: string
          notes: string
          owner_uid: string
          status: string
          updated_at: string
          urgency: string | null
        }
        ComputedFields: never
        Insert: {
          advocate_id: string
          advocate_name?: string
          case_title: string
          court_forum: string
          court_room?: string
          created_at?: string
          hearing_date: string
          hearing_time?: string
          hearing_type: string
          id: string
          matter_id?: string | null
          matter_reference?: string
          notes?: string
          owner_uid: string
          status?: string
          updated_at?: string
          urgency?: string | null
        }
        Update: {
          advocate_id?: string
          advocate_name?: string
          case_title?: string
          court_forum?: string
          court_room?: string
          created_at?: string
          hearing_date?: string
          hearing_time?: string
          hearing_type?: string
          id?: string
          matter_id?: string | null
          matter_reference?: string
          notes?: string
          owner_uid?: string
          status?: string
          updated_at?: string
          urgency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advocate_court_dates_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "advocate_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_court_dates_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_court_dates_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_documents: {
        Row: {
          advocate_id: string
          advocate_name: string
          created_at: string
          doc_type: string
          due_date: string | null
          id: string
          matter_id: string | null
          matter_reference: string
          notes: string
          owner_uid: string
          progress_percent: number
          stage: string
          storage_path: string | null
          title: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          advocate_id: string
          advocate_name?: string
          created_at?: string
          doc_type: string
          due_date?: string | null
          id: string
          matter_id?: string | null
          matter_reference?: string
          notes?: string
          owner_uid: string
          progress_percent?: number
          stage?: string
          storage_path?: string | null
          title: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          advocate_id?: string
          advocate_name?: string
          created_at?: string
          doc_type?: string
          due_date?: string | null
          id?: string
          matter_id?: string | null
          matter_reference?: string
          notes?: string
          owner_uid?: string
          progress_percent?: number
          stage?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_documents_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "advocate_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_documents_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_documents_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_job_updates: {
        Row: {
          advocate_id: string
          body: string
          created_at: string
          document_name: string | null
          document_path: string | null
          id: string
          progress_percent: number
          service_request_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          advocate_id: string
          body?: string
          created_at?: string
          document_name?: string | null
          document_path?: string | null
          id?: string
          progress_percent?: number
          service_request_id: string
          status?: string
          title: string
        }
        Update: {
          advocate_id?: string
          body?: string
          created_at?: string
          document_name?: string | null
          document_path?: string | null
          id?: string
          progress_percent?: number
          service_request_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_job_updates_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_job_updates_service_request_id_fkey"
            columns: ["service_request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_matter_proposals: {
        Row: {
          admin_note: string
          advocate_id: string
          client_email: string
          client_name: string
          client_phone: string
          created_at: string
          description: string
          forum: string
          id: string
          proposed_reference: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          advocate_id: string
          client_email: string
          client_name: string
          client_phone?: string
          created_at?: string
          description?: string
          forum?: string
          id?: string
          proposed_reference?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          admin_note?: string
          advocate_id?: string
          client_email?: string
          client_name?: string
          client_phone?: string
          created_at?: string
          description?: string
          forum?: string
          id?: string
          proposed_reference?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_matter_proposals_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_matter_proposals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_practising_certificates: {
        Row: {
          admin_note: string
          advocate_id: string
          certificate_number: string
          certificate_year: number
          created_at: string
          expiry_date: string
          file_name: string
          id: string
          issue_date: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          advocate_id: string
          certificate_number: string
          certificate_year: number
          created_at?: string
          expiry_date: string
          file_name: string
          id?: string
          issue_date?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          admin_note?: string
          advocate_id?: string
          certificate_number?: string
          certificate_year?: number
          created_at?: string
          expiry_date?: string
          file_name?: string
          id?: string
          issue_date?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_practising_certificates_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_practising_certificates_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_private_profiles: {
        Row: {
          advocate_id: string
          email: string
          lsk_practising_cert: string
          owner_uid: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advocate_id: string
          email?: string
          lsk_practising_cert?: string
          owner_uid: string
          phone?: string
          updated_at?: string
        }
        Update: {
          advocate_id?: string
          email?: string
          lsk_practising_cert?: string
          owner_uid?: string
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_private_profiles_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: true
            referencedRelation: "advocate_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_private_profiles_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_public_profiles: {
        Row: {
          availability_status: string
          bio: string
          credentials: string
          id: string
          is_public_directory: boolean
          name: string
          owner_uid: string | null
          photo_url: string | null
          profile_review_status: string
          role_title: string
          roll_number: string
          specialties: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability_status?: string
          bio?: string
          credentials?: string
          id: string
          is_public_directory?: boolean
          name: string
          owner_uid?: string | null
          photo_url?: string | null
          profile_review_status?: string
          role_title?: string
          roll_number?: string
          specialties?: string[]
          title?: string
          updated_at?: string
        }
        Update: {
          availability_status?: string
          bio?: string
          credentials?: string
          id?: string
          is_public_directory?: boolean
          name?: string
          owner_uid?: string | null
          photo_url?: string | null
          profile_review_status?: string
          role_title?: string
          roll_number?: string
          specialties?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_public_profiles_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      advocate_requests: {
        Row: {
          admin_note: string
          advocate_id: string
          advocate_name: string
          created_at: string
          details: string
          id: string
          owner_uid: string
          proposed_changes_summary: string
          request_type: string
          reviewed_by: string | null
          reviewed_by_email: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          advocate_id: string
          advocate_name?: string
          created_at?: string
          details: string
          id: string
          owner_uid: string
          proposed_changes_summary?: string
          request_type: string
          reviewed_by?: string | null
          reviewed_by_email?: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          admin_note?: string
          advocate_id?: string
          advocate_name?: string
          created_at?: string
          details?: string
          id?: string
          owner_uid?: string
          proposed_changes_summary?: string
          request_type?: string
          reviewed_by?: string | null
          reviewed_by_email?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advocate_requests_advocate_id_fkey"
            columns: ["advocate_id"]
            isOneToOne: false
            referencedRelation: "advocate_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_requests_owner_uid_fkey"
            columns: ["owner_uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advocate_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      firm_activity_audit: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_table: string
          event_type: string
          id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_table: string
          event_type: string
          id?: string
          summary: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_table?: string
          event_type?: string
          id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "firm_activity_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      firm_notifications: {
        Row: {
          body: string
          created_at: string
          event_type: string
          id: string
          read_at: string | null
          recipient_role: string
          related_id: string | null
          related_table: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          event_type: string
          id?: string
          read_at?: string | null
          recipient_role?: string
          related_id?: string | null
          related_table?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          event_type?: string
          id?: string
          read_at?: string | null
          recipient_role?: string
          related_id?: string | null
          related_table?: string | null
          title?: string
        }
        Relationships: []
      }
      matter_documents: {
        Row: {
          category: string
          client_visible: boolean
          created_at: string
          due_date: string | null
          file_name: string
          id: string
          lifecycle_stage: string
          matter_id: string
          mime_type: string | null
          progress_percent: number
          size_bytes: number | null
          storage_path: string
          updated_at: string
          uploaded_by: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          client_visible?: boolean
          created_at?: string
          due_date?: string | null
          file_name: string
          id?: string
          lifecycle_stage?: string
          matter_id: string
          mime_type?: string | null
          progress_percent?: number
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          uploaded_by: string
          urgency?: string
        }
        Update: {
          category?: string
          client_visible?: boolean
          created_at?: string
          due_date?: string | null
          file_name?: string
          id?: string
          lifecycle_stage?: string
          matter_id?: string
          mime_type?: string | null
          progress_percent?: number
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          uploaded_by?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_documents_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matter_messages: {
        Row: {
          attachment_path: string | null
          body: string
          created_at: string
          id: string
          matter_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          body: string
          created_at?: string
          id?: string
          matter_id: string
          sender_id: string
        }
        Update: {
          attachment_path?: string | null
          body?: string
          created_at?: string
          id?: string
          matter_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_messages_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matter_updates: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          matter_id: string
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          matter_id: string
          title: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          matter_id?: string
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "matter_updates_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matter_updates_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "matters"
            referencedColumns: ["id"]
          },
        ]
      }
      matters: {
        Row: {
          assigned_advocate_id: string | null
          bench: string
          cause_list_no: string
          client_id: string
          created_at: string
          created_by: string | null
          cts_number: string
          description: string
          forum: string
          id: string
          next_hearing_at: string | null
          opened_at: string
          reference: string
          status: string
          title: string
          updated_at: string
          virtual_court_room: string
        }
        ComputedFields: never
        Insert: {
          assigned_advocate_id?: string | null
          bench?: string
          cause_list_no?: string
          client_id: string
          created_at?: string
          created_by?: string | null
          cts_number?: string
          description?: string
          forum?: string
          id?: string
          next_hearing_at?: string | null
          opened_at?: string
          reference: string
          status?: string
          title: string
          updated_at?: string
          virtual_court_room?: string
        }
        Update: {
          assigned_advocate_id?: string | null
          bench?: string
          cause_list_no?: string
          client_id?: string
          created_at?: string
          created_by?: string | null
          cts_number?: string
          description?: string
          forum?: string
          id?: string
          next_hearing_at?: string | null
          opened_at?: string
          reference?: string
          status?: string
          title?: string
          updated_at?: string
          virtual_court_room?: string
        }
        Relationships: [
          {
            foreignKeyName: "matters_assigned_advocate_id_fkey"
            columns: ["assigned_advocate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matters_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matters_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          application_review_note: string | null
          application_reviewed_at: string | null
          application_reviewed_by: string | null
          avatar_path: string | null
          contact_role: string
          created_at: string
          email: string | null
          email_verified: boolean
          full_name: string
          id: string
          organization_name: string
          phone: string | null
          professional_registration_number: string
          requested_role: string
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          application_review_note?: string | null
          application_reviewed_at?: string | null
          application_reviewed_by?: string | null
          avatar_path?: string | null
          contact_role?: string
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name?: string
          id: string
          organization_name?: string
          phone?: string | null
          professional_registration_number?: string
          requested_role?: string
          role?: string
          updated_at?: string
        }
        Update: {
          account_status?: string
          application_review_note?: string | null
          application_reviewed_at?: string | null
          application_reviewed_by?: string | null
          avatar_path?: string | null
          contact_role?: string
          created_at?: string
          email?: string | null
          email_verified?: boolean
          full_name?: string
          id?: string
          organization_name?: string
          phone?: string | null
          professional_registration_number?: string
          requested_role?: string
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_application_reviewed_by_fkey"
            columns: ["application_reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_catalog: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_active: boolean
          name: string
          price_kes: number | null
          price_verified: boolean
          pricing_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_active?: boolean
          name: string
          price_kes?: number | null
          price_verified?: boolean
          pricing_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          price_kes?: number | null
          price_verified?: boolean
          pricing_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_catalog_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_catalog_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          assigned_advocate_id: string | null
          client_id: string
          client_instructions: string
          completed_document_name: string | null
          completed_document_path: string | null
          created_at: string
          deadline_at: string | null
          id: string
          quote_approved_at: string | null
          quote_approved_by: string | null
          quote_note: string
          quoted_price_kes: number | null
          service_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_advocate_id?: string | null
          client_id: string
          client_instructions?: string
          completed_document_name?: string | null
          completed_document_path?: string | null
          created_at?: string
          deadline_at?: string | null
          id?: string
          quote_approved_at?: string | null
          quote_approved_by?: string | null
          quote_note?: string
          quoted_price_kes?: number | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_advocate_id?: string | null
          client_id?: string
          client_instructions?: string
          completed_document_name?: string | null
          completed_document_path?: string | null
          created_at?: string
          deadline_at?: string | null
          id?: string
          quote_approved_at?: string | null
          quote_approved_by?: string | null
          quote_note?: string
          quoted_price_kes?: number | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_assigned_advocate_id_fkey"
            columns: ["assigned_advocate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_quote_approved_by_fkey"
            columns: ["quote_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
