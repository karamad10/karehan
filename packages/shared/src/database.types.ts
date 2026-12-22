export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      ai_assist_outputs: {
        Row: {
          created_at: string
          created_by: string | null
          feature: string
          organization_id: string
          result: Json
          subject_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          feature: string
          organization_id: string
          result: Json
          subject_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          feature?: string
          organization_id?: string
          result?: Json
          subject_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_assist_outputs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_match_digests: {
        Row: {
          audience: string
          created_at: string
          id: string
          matches: Json
          summary: string | null
          user_id: string
        }
        Insert: {
          audience: string
          created_at?: string
          id?: string
          matches?: Json
          summary?: string | null
          user_id: string
        }
        Update: {
          audience?: string
          created_at?: string
          id?: string
          matches?: Json
          summary?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_match_digests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_response_settings: {
        Row: {
          acknowledge_applications: boolean
          created_at: string
          enabled: boolean
          mode: string
          organization_id: string
          signature: string | null
          tone: string
          updated_at: string
        }
        Insert: {
          acknowledge_applications?: boolean
          created_at?: string
          enabled?: boolean
          mode?: string
          organization_id: string
          signature?: string | null
          tone?: string
          updated_at?: string
        }
        Update: {
          acknowledge_applications?: boolean
          created_at?: string
          enabled?: boolean
          mode?: string
          organization_id?: string
          signature?: string | null
          tone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_response_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_feedback: {
        Row: {
          created_at: string
          helpful: boolean
          topic: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          helpful: boolean
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          helpful?: boolean
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      app_settings_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: number
          key: string
          new_value: Json | null
          old_value: Json | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: never
          key: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: never
          key?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: []
      }
      application_notes: {
        Row: {
          application_id: string
          body: string
          employer_id: string
          updated_at: string
        }
        Insert: {
          application_id: string
          body: string
          employer_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          body?: string
          employer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_notes_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string
          after: Json | null
          at: string
          before: Json | null
          id: number
          ip: string | null
          target_id: string | null
          target_type: string
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_role: string
          after?: Json | null
          at?: string
          before?: Json | null
          id?: number
          ip?: string | null
          target_id?: string | null
          target_type: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string
          after?: Json | null
          at?: string
          before?: Json | null
          id?: number
          ip?: string | null
          target_id?: string | null
          target_type?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      applications: {
        Row: {
          ai_acknowledged_at: string | null
          cover_letter: string | null
          created_at: string
          id: string
          is_external: boolean
          job_id: string
          seeker_id: string
          source: string | null
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        Insert: {
          ai_acknowledged_at?: string | null
          cover_letter?: string | null
          created_at?: string
          id?: string
          is_external?: boolean
          job_id: string
          seeker_id: string
          source?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          ai_acknowledged_at?: string | null
          cover_letter?: string | null
          created_at?: string
          id?: string
          is_external?: boolean
          job_id?: string
          seeker_id?: string
          source?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      assessment_templates: {
        Row: {
          created_at: string
          id: string
          kind: string
          launch_url: string
          name: string
          organization_id: string
          provider: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          launch_url: string
          name: string
          organization_id: string
          provider: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          launch_url?: string
          name?: string
          organization_id?: string
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          application_id: string | null
          completed_at: string | null
          id: string
          max_score: number | null
          organization_id: string
          provider_ref: string | null
          result_url: string | null
          score: number | null
          seeker_id: string
          sent_at: string
          sent_by: string | null
          status: string
          template_id: string | null
          updated_at: string
        }
        Insert: {
          application_id?: string | null
          completed_at?: string | null
          id?: string
          max_score?: number | null
          organization_id: string
          provider_ref?: string | null
          result_url?: string | null
          score?: number | null
          seeker_id: string
          sent_at?: string
          sent_by?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          completed_at?: string | null
          id?: string
          max_score?: number | null
          organization_id?: string
          provider_ref?: string | null
          result_url?: string | null
          score?: number | null
          seeker_id?: string
          sent_at?: string
          sent_by?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "assessment_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_testers: {
        Row: {
          added_at: string
          email: string
          note: string | null
          store: string
        }
        Insert: {
          added_at?: string
          email: string
          note?: string | null
          store?: string
        }
        Update: {
          added_at?: string
          email?: string
          note?: string | null
          store?: string
        }
        Relationships: []
      }
      broadcasts: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          segment: string
          sent_count: number
          title: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          segment: string
          sent_count?: number
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          segment?: string
          sent_count?: number
          title?: string
        }
        Relationships: []
      }
      candidate_searches: {
        Row: {
          created_at: string
          created_by: string | null
          filters: Json
          id: string
          label: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          filters?: Json
          id?: string
          label: string
          organization_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          filters?: Json
          id?: string
          label?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_searches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_searches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_unlocks: {
        Row: {
          employer_id: string
          seeker_id: string
          unlocked_at: string
          unlocked_by: string | null
        }
        Insert: {
          employer_id: string
          seeker_id: string
          unlocked_at?: string
          unlocked_by?: string | null
        }
        Update: {
          employer_id?: string
          seeker_id?: string
          unlocked_at?: string
          unlocked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_unlocks_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_unlocks_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_unlocks_unlocked_by_fkey"
            columns: ["unlocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      certifications: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_custom: boolean
          name: string
          name_normalized: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_custom?: boolean
          name: string
          name_normalized: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_custom?: boolean
          name?: string
          name_normalized?: string
        }
        Relationships: []
      }
      client_companies: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          id: string
          industry: string | null
          logo_url: string | null
          name: string
          notes: string | null
          organization_id: string
          status: string
          updated_at: string
          website: string | null
        }
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          name: string
          notes?: string | null
          organization_id: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          name?: string
          notes?: string | null
          organization_id?: string
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_companies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_companies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      company_media: {
        Row: {
          author_name: string | null
          author_role: string | null
          body: string | null
          created_at: string
          id: string
          image_url: string | null
          is_published: boolean
          kind: string
          organization_id: string
          position: number
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          author_name?: string | null
          author_role?: string | null
          body?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          kind: string
          organization_id: string
          position?: number
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          author_name?: string | null
          author_role?: string | null
          body?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          kind?: string
          organization_id?: string
          position?: number
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_media_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reports: {
        Row: {
          admin_note: string | null
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          status: string
          target_id: string
          target_type: string
          target_user_id: string | null
        }
        Insert: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          status?: string
          target_id: string
          target_type: string
          target_user_id?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          status?: string
          target_id?: string
          target_type?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reports_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_plan_allowances: {
        Row: {
          credit_type: string
          period: string
          plan: string
          total: number | null
        }
        Insert: {
          credit_type: string
          period?: string
          plan: string
          total?: number | null
        }
        Update: {
          credit_type?: string
          period?: string
          plan?: string
          total?: number | null
        }
        Relationships: []
      }
      credit_topups: {
        Row: {
          amount: number
          created_at: string
          credit_type: string
          employer_id: string
          granted_by: string | null
          id: string
          reference: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          credit_type: string
          employer_id: string
          granted_by?: string | null
          id?: string
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          credit_type?: string
          employer_id?: string
          granted_by?: string | null
          id?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credit_topups_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_topups_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_extractions: {
        Row: {
          created_at: string
          extracted: Json
          file_path: string
          id: string
          model: string
          profile_id: string
        }
        Insert: {
          created_at?: string
          extracted: Json
          file_path: string
          id?: string
          model: string
          profile_id: string
        }
        Update: {
          created_at?: string
          extracted?: Json
          file_path?: string
          id?: string
          model?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_extractions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_folder_items: {
        Row: {
          added_by: string | null
          created_at: string
          folder_id: string
          note: string | null
          seeker_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          folder_id: string
          note?: string | null
          seeker_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          folder_id?: string
          note?: string | null
          seeker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_folder_items_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_folder_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "cv_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_folder_items_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_folders: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_folders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      education: {
        Row: {
          created_at: string
          degree: string | null
          description: string | null
          end_year: number | null
          field_of_study: string | null
          grade: string | null
          grade_system: string | null
          id: string
          institution: string
          profile_id: string
          start_year: number | null
        }
        Insert: {
          created_at?: string
          degree?: string | null
          description?: string | null
          end_year?: number | null
          field_of_study?: string | null
          grade?: string | null
          grade_system?: string | null
          id?: string
          institution: string
          profile_id: string
          start_year?: number | null
        }
        Update: {
          created_at?: string
          degree?: string | null
          description?: string | null
          end_year?: number | null
          field_of_study?: string | null
          grade?: string | null
          grade_system?: string | null
          id?: string
          institution?: string
          profile_id?: string
          start_year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "education_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      email_preferences: {
        Row: {
          job_match_email: boolean
          job_match_frequency: string
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          job_match_email?: boolean
          job_match_frequency?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          job_match_email?: boolean
          job_match_frequency?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_branding_grants: {
        Row: {
          created_at: string
          free_until: string
          organization_id: string
          paid_until: string | null
        }
        Insert: {
          created_at?: string
          free_until: string
          organization_id: string
          paid_until?: string | null
        }
        Update: {
          created_at?: string
          free_until?: string
          organization_id?: string
          paid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_branding_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_credits: {
        Row: {
          carried: number
          credit_type: string
          employer_id: string
          period_end: string
          period_start: string
          purchased: number
          total: number | null
          updated_at: string
          used: number
        }
        Insert: {
          carried?: number
          credit_type: string
          employer_id: string
          period_end?: string
          period_start?: string
          purchased?: number
          total?: number | null
          updated_at?: string
          used?: number
        }
        Update: {
          carried?: number
          credit_type?: string
          employer_id?: string
          period_end?: string
          period_start?: string
          purchased?: number
          total?: number | null
          updated_at?: string
          used?: number
        }
        Relationships: [
          {
            foreignKeyName: "employer_credits_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_profiles: {
        Row: {
          account_kind: string
          ai_match_enabled: boolean
          career_page_enabled: boolean
          career_page_headline: string | null
          career_page_intro: string | null
          career_page_slug: string | null
          company_name: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          cover_image_url: string | null
          description: string | null
          email_domain_verified: boolean
          hq_location: string | null
          industry: string | null
          intent_answers: Json | null
          intent_embedding: string | null
          intent_parsed: Json | null
          intent_parsed_at: string | null
          intent_text: string | null
          is_featured_employer: boolean
          last_manual_match_at: string | null
          license_verified: boolean
          logo_url: string | null
          profile_id: string
          size: string | null
          trade_license_no: string | null
          website: string | null
        }
        Insert: {
          account_kind?: string
          ai_match_enabled?: boolean
          career_page_enabled?: boolean
          career_page_headline?: string | null
          career_page_intro?: string | null
          career_page_slug?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          cover_image_url?: string | null
          description?: string | null
          email_domain_verified?: boolean
          hq_location?: string | null
          industry?: string | null
          intent_answers?: Json | null
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          is_featured_employer?: boolean
          last_manual_match_at?: string | null
          license_verified?: boolean
          logo_url?: string | null
          profile_id: string
          size?: string | null
          trade_license_no?: string | null
          website?: string | null
        }
        Update: {
          account_kind?: string
          ai_match_enabled?: boolean
          career_page_enabled?: boolean
          career_page_headline?: string | null
          career_page_intro?: string | null
          career_page_slug?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          cover_image_url?: string | null
          description?: string | null
          email_domain_verified?: boolean
          hq_location?: string | null
          industry?: string | null
          intent_answers?: Json | null
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          is_featured_employer?: boolean
          last_manual_match_at?: string | null
          license_verified?: boolean
          logo_url?: string | null
          profile_id?: string
          size?: string | null
          trade_license_no?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_feedback: {
        Row: {
          body: string | null
          concerns: string | null
          employer_id: string
          interview_id: string
          rating: number | null
          recommendation: string | null
          strengths: string | null
          updated_at: string
        }
        Insert: {
          body?: string | null
          concerns?: string | null
          employer_id: string
          interview_id: string
          rating?: number | null
          recommendation?: string | null
          strengths?: string | null
          updated_at?: string
        }
        Update: {
          body?: string | null
          concerns?: string | null
          employer_id?: string
          interview_id?: string
          rating?: number | null
          recommendation?: string | null
          strengths?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_feedback_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_feedback_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: true
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
        ]
      }
      interviews: {
        Row: {
          application_id: string
          created_at: string
          duration_minutes: number
          employer_id: string
          id: string
          location: string | null
          meeting_url: string | null
          mode: string
          notes: string | null
          scheduled_at: string
          status: string
          updated_at: string
        }
        Insert: {
          application_id: string
          created_at?: string
          duration_minutes?: number
          employer_id: string
          id?: string
          location?: string | null
          meeting_url?: string | null
          mode?: string
          notes?: string | null
          scheduled_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          duration_minutes?: number
          employer_id?: string
          id?: string
          location?: string | null
          meeting_url?: string | null
          mode?: string
          notes?: string | null
          scheduled_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_assignments: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_assignments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_bookmarks: {
        Row: {
          created_at: string
          job_id: string
          seeker_id: string
        }
        Insert: {
          created_at?: string
          job_id: string
          seeker_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          seeker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_bookmarks_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_bookmarks_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      job_categories: {
        Row: {
          id: string
          name: string
          name_normalized: string
        }
        Insert: {
          id?: string
          name: string
          name_normalized: string
        }
        Update: {
          id?: string
          name?: string
          name_normalized?: string
        }
        Relationships: []
      }
      job_invites: {
        Row: {
          created_at: string
          employer_id: string
          id: string
          job_id: string
          message: string | null
          seeker_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          employer_id: string
          id?: string
          job_id: string
          message?: string | null
          seeker_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          employer_id?: string
          id?: string
          job_id?: string
          message?: string | null
          seeker_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_invites_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "job_invites_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_invites_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      job_match_email_jobs: {
        Row: {
          clicked_at: string | null
          job_id: string
          send_id: string
          user_id: string
        }
        Insert: {
          clicked_at?: string | null
          job_id: string
          send_id: string
          user_id: string
        }
        Update: {
          clicked_at?: string | null
          job_id?: string
          send_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_match_email_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_email_jobs_send_id_fkey"
            columns: ["send_id"]
            isOneToOne: false
            referencedRelation: "job_match_email_sends"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_match_email_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_match_email_sends: {
        Row: {
          created_at: string
          first_click_at: string | null
          frequency: string
          id: string
          job_count: number
          opened_at: string | null
          resend_id: string | null
          run_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          first_click_at?: string | null
          frequency: string
          id?: string
          job_count: number
          opened_at?: string | null
          resend_id?: string | null
          run_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          first_click_at?: string | null
          frequency?: string
          id?: string
          job_count?: number
          opened_at?: string | null
          resend_id?: string | null
          run_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_match_email_sends_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_seeker_certifications: {
        Row: {
          certification_id: string
          profile_id: string
        }
        Insert: {
          certification_id: string
          profile_id: string
        }
        Update: {
          certification_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_seeker_certifications_certification_id_fkey"
            columns: ["certification_id"]
            isOneToOne: false
            referencedRelation: "certifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_seeker_certifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      job_seeker_languages: {
        Row: {
          language_id: string
          level: Database["public"]["Enums"]["language_level"]
          profile_id: string
        }
        Insert: {
          language_id: string
          level?: Database["public"]["Enums"]["language_level"]
          profile_id: string
        }
        Update: {
          language_id?: string
          level?: Database["public"]["Enums"]["language_level"]
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_seeker_languages_language_id_fkey"
            columns: ["language_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_seeker_languages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      job_seeker_profiles: {
        Row: {
          ai_cv_consent_at: string | null
          ai_match_enabled: boolean
          bio: string | null
          completeness_pct: number
          country_code: string | null
          cv_file_name: string | null
          cv_uploaded_at: string | null
          cv_url: string | null
          date_of_birth: string | null
          desired_salary: number | null
          desired_salary_currency: string | null
          driving_license_type: string | null
          education_level: Database["public"]["Enums"]["education_level"] | null
          field_of_study: string | null
          gender: Database["public"]["Enums"]["gender"] | null
          github_url: string | null
          has_driving_license: boolean
          headline: string | null
          intent_answers: Json | null
          intent_embedding: string | null
          intent_parsed: Json | null
          intent_parsed_at: string | null
          intent_text: string | null
          last_manual_match_at: string | null
          linkedin_url: string | null
          location: string | null
          nationality: string | null
          notice_period: Database["public"]["Enums"]["notice_period"] | null
          phone: string | null
          preferred_cities: string[]
          preferred_countries: string[]
          profile_id: string
          total_experience_years: number | null
          visa_status: Database["public"]["Enums"]["visa_status"] | null
          website_url: string | null
          willing_to_relocate: boolean
        }
        Insert: {
          ai_cv_consent_at?: string | null
          ai_match_enabled?: boolean
          bio?: string | null
          completeness_pct?: number
          country_code?: string | null
          cv_file_name?: string | null
          cv_uploaded_at?: string | null
          cv_url?: string | null
          date_of_birth?: string | null
          desired_salary?: number | null
          desired_salary_currency?: string | null
          driving_license_type?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          field_of_study?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          github_url?: string | null
          has_driving_license?: boolean
          headline?: string | null
          intent_answers?: Json | null
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          last_manual_match_at?: string | null
          linkedin_url?: string | null
          location?: string | null
          nationality?: string | null
          notice_period?: Database["public"]["Enums"]["notice_period"] | null
          phone?: string | null
          preferred_cities?: string[]
          preferred_countries?: string[]
          profile_id: string
          total_experience_years?: number | null
          visa_status?: Database["public"]["Enums"]["visa_status"] | null
          website_url?: string | null
          willing_to_relocate?: boolean
        }
        Update: {
          ai_cv_consent_at?: string | null
          ai_match_enabled?: boolean
          bio?: string | null
          completeness_pct?: number
          country_code?: string | null
          cv_file_name?: string | null
          cv_uploaded_at?: string | null
          cv_url?: string | null
          date_of_birth?: string | null
          desired_salary?: number | null
          desired_salary_currency?: string | null
          driving_license_type?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          field_of_study?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          github_url?: string | null
          has_driving_license?: boolean
          headline?: string | null
          intent_answers?: Json | null
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          last_manual_match_at?: string | null
          linkedin_url?: string | null
          location?: string | null
          nationality?: string | null
          notice_period?: Database["public"]["Enums"]["notice_period"] | null
          phone?: string | null
          preferred_cities?: string[]
          preferred_countries?: string[]
          profile_id?: string
          total_experience_years?: number | null
          visa_status?: Database["public"]["Enums"]["visa_status"] | null
          website_url?: string | null
          willing_to_relocate?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "job_seeker_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_seeker_skills: {
        Row: {
          profile_id: string
          skill_id: string
        }
        Insert: {
          profile_id: string
          skill_id: string
        }
        Update: {
          profile_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_seeker_skills_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "job_seeker_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      job_skills: {
        Row: {
          job_id: string
          skill_id: string
        }
        Insert: {
          job_id: string
          skill_id: string
        }
        Update: {
          job_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_skills_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          application_deadline: string
          apply_url: string | null
          category: string | null
          client_company_id: string | null
          created_at: string
          criteria_flags: string[]
          criteria_reviewed_at: string | null
          criteria_reviewed_by: string | null
          description: string
          description_ar: string | null
          designation: string | null
          education_level_required:
            | Database["public"]["Enums"]["education_level"]
            | null
          embedding: string | null
          embedding_updated_at: string | null
          employer_id: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level:
            | Database["public"]["Enums"]["experience_level"]
            | null
          experience_max: number | null
          experience_min: number | null
          gender_preference: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin: boolean
          id: string
          is_confidential: boolean
          is_featured: boolean
          is_test_data: boolean
          location_mode: Database["public"]["Enums"]["location_mode"]
          location_text: string | null
          moderation_reason: string | null
          nationality_requirement: string | null
          salary_currency: string | null
          salary_max: number | null
          salary_min: number | null
          salary_period: string | null
          status: Database["public"]["Enums"]["job_status"]
          test_data_expires_at: string | null
          test_data_label: string | null
          title: string
          title_ar: string | null
          updated_at: string
        }
        Insert: {
          application_deadline: string
          apply_url?: string | null
          category?: string | null
          client_company_id?: string | null
          created_at?: string
          criteria_flags?: string[]
          criteria_reviewed_at?: string | null
          criteria_reviewed_by?: string | null
          description: string
          description_ar?: string | null
          designation?: string | null
          education_level_required?:
            | Database["public"]["Enums"]["education_level"]
            | null
          embedding?: string | null
          embedding_updated_at?: string | null
          employer_id: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level?:
            | Database["public"]["Enums"]["experience_level"]
            | null
          experience_max?: number | null
          experience_min?: number | null
          gender_preference?: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin?: boolean
          id?: string
          is_confidential?: boolean
          is_featured?: boolean
          is_test_data?: boolean
          location_mode: Database["public"]["Enums"]["location_mode"]
          location_text?: string | null
          moderation_reason?: string | null
          nationality_requirement?: string | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          title: string
          title_ar?: string | null
          updated_at?: string
        }
        Update: {
          application_deadline?: string
          apply_url?: string | null
          category?: string | null
          client_company_id?: string | null
          created_at?: string
          criteria_flags?: string[]
          criteria_reviewed_at?: string | null
          criteria_reviewed_by?: string | null
          description?: string
          description_ar?: string | null
          designation?: string | null
          education_level_required?:
            | Database["public"]["Enums"]["education_level"]
            | null
          embedding?: string | null
          embedding_updated_at?: string | null
          employer_id?: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          experience_level?:
            | Database["public"]["Enums"]["experience_level"]
            | null
          experience_max?: number | null
          experience_min?: number | null
          gender_preference?: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin?: boolean
          id?: string
          is_confidential?: boolean
          is_featured?: boolean
          is_test_data?: boolean
          location_mode?: Database["public"]["Enums"]["location_mode"]
          location_text?: string | null
          moderation_reason?: string | null
          nationality_requirement?: string | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          title?: string
          title_ar?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_client_company_id_fkey"
            columns: ["client_company_id"]
            isOneToOne: false
            referencedRelation: "client_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      languages: {
        Row: {
          id: string
          name: string
          name_normalized: string
        }
        Insert: {
          id?: string
          name: string
          name_normalized: string
        }
        Update: {
          id?: string
          name?: string
          name_normalized?: string
        }
        Relationships: []
      }
      message_thread_reads: {
        Row: {
          last_read_at: string
          thread_id: string
          user_id: string
        }
        Insert: {
          last_read_at: string
          thread_id: string
          user_id: string
        }
        Update: {
          last_read_at?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_thread_reads_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          created_at: string
          employer_id: string | null
          id: string
          job_id: string | null
          participant_a_id: string
          participant_b_id: string
          post_id: string | null
          premium_pinned: boolean
          seeker_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          employer_id?: string | null
          id?: string
          job_id?: string | null
          participant_a_id: string
          participant_b_id: string
          post_id?: string | null
          premium_pinned?: boolean
          seeker_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          employer_id?: string | null
          id?: string
          job_id?: string | null
          participant_a_id?: string
          participant_b_id?: string
          post_id?: string | null
          premium_pinned?: boolean
          seeker_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "message_threads_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_participant_a_id_fkey"
            columns: ["participant_a_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_participant_b_id_fkey"
            columns: ["participant_b_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          sender_id: string
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          app_status_updates: boolean
          billing_alerts: boolean
          job_alerts: boolean
          new_applicants: boolean
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          app_status_updates?: boolean
          billing_alerts?: boolean
          job_alerts?: boolean
          new_applicants?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          app_status_updates?: boolean
          billing_alerts?: boolean
          job_alerts?: boolean
          new_applicants?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          data: Json
          id: string
          read: boolean
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          data?: Json
          id?: string
          read?: boolean
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: Json
          id?: string
          read?: boolean
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: []
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
        }
        Insert: {
          created_at?: string
          id: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      plan_features: {
        Row: {
          ai_response_manager: boolean
          can_post_jobs: boolean
          dedicated_account_manager: boolean
          featured_employer_badge: boolean
          featured_listings: boolean
          max_active_jobs: number | null
          plan: string
          rollover_months: number
          seats: number
        }
        Insert: {
          ai_response_manager?: boolean
          can_post_jobs?: boolean
          dedicated_account_manager?: boolean
          featured_employer_badge?: boolean
          featured_listings?: boolean
          max_active_jobs?: number | null
          plan: string
          rollover_months?: number
          seats: number
        }
        Update: {
          ai_response_manager?: boolean
          can_post_jobs?: boolean
          dedicated_account_manager?: boolean
          featured_employer_badge?: boolean
          featured_listings?: boolean
          max_active_jobs?: number | null
          plan?: string
          rollover_months?: number
          seats?: number
        }
        Relationships: []
      }
      post_images: {
        Row: {
          created_at: string
          id: string
          position: number
          post_id: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          position?: number
          post_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          post_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_images_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_avatar_url: string | null
          author_id: string
          author_name: string | null
          author_role: Database["public"]["Enums"]["user_role"]
          body: string
          created_at: string
          hidden_by_admin: boolean
          id: string
          image_layout: string
          image_url: string | null
          is_highlighted: boolean
          moderation_reason: string | null
          updated_at: string
        }
        Insert: {
          author_avatar_url?: string | null
          author_id: string
          author_name?: string | null
          author_role: Database["public"]["Enums"]["user_role"]
          body: string
          created_at?: string
          hidden_by_admin?: boolean
          id?: string
          image_layout?: string
          image_url?: string | null
          is_highlighted?: boolean
          moderation_reason?: string | null
          updated_at?: string
        }
        Update: {
          author_avatar_url?: string | null
          author_id?: string
          author_name?: string | null
          author_role?: Database["public"]["Enums"]["user_role"]
          body?: string
          created_at?: string
          hidden_by_admin?: boolean
          id?: string
          image_layout?: string
          image_url?: string | null
          is_highlighted?: boolean
          moderation_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          admin_role: Database["public"]["Enums"]["admin_role"] | null
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_demo: boolean
          is_test_data: boolean
          language: string
          last_active_at: string | null
          onboarding_completed: boolean
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["account_status"]
          test_data_expires_at: string | null
          test_data_label: string | null
          timezone: string | null
          updated_at: string
        }
        Insert: {
          admin_role?: Database["public"]["Enums"]["admin_role"] | null
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_demo?: boolean
          is_test_data?: boolean
          language?: string
          last_active_at?: string | null
          onboarding_completed?: boolean
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          admin_role?: Database["public"]["Enums"]["admin_role"] | null
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_demo?: boolean
          is_test_data?: boolean
          language?: string
          last_active_at?: string | null
          onboarding_completed?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          platform: string | null
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          platform?: string | null
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          platform?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          permission: string
          role: Database["public"]["Enums"]["org_role"]
        }
        Insert: {
          permission: string
          role: Database["public"]["Enums"]["org_role"]
        }
        Update: {
          permission?: string
          role?: Database["public"]["Enums"]["org_role"]
        }
        Relationships: []
      }
      saved_searches: {
        Row: {
          categories: string[] | null
          category: string | null
          created_at: string
          employment_type: string | null
          employment_types: string[] | null
          id: string
          keyword: string | null
          label: string
          location_mode: string | null
          location_modes: string[] | null
          salary_min: number | null
          user_id: string
        }
        Insert: {
          categories?: string[] | null
          category?: string | null
          created_at?: string
          employment_type?: string | null
          employment_types?: string[] | null
          id?: string
          keyword?: string | null
          label: string
          location_mode?: string | null
          location_modes?: string[] | null
          salary_min?: number | null
          user_id: string
        }
        Update: {
          categories?: string[] | null
          category?: string | null
          created_at?: string
          employment_type?: string | null
          employment_types?: string[] | null
          id?: string
          keyword?: string | null
          label?: string
          location_mode?: string | null
          location_modes?: string[] | null
          salary_min?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_searches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_custom: boolean
          name: string
          name_normalized: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_custom?: boolean
          name: string
          name_normalized: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_custom?: boolean
          name?: string
          name_normalized?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_cycle: string | null
          billing_mode: string | null
          cancel_at_period_end: boolean
          current_period_end: string | null
          employer_id: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          term_end: string | null
          term_start: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          billing_cycle?: string | null
          billing_mode?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          employer_id: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          term_end?: string | null
          term_start?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_cycle?: string | null
          billing_mode?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          employer_id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          term_end?: string | null
          term_start?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: true
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      work_experience: {
        Row: {
          company: string
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          is_current: boolean
          profile_id: string
          start_date: string
          title: string
        }
        Insert: {
          company: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean
          profile_id: string
          start_date: string
          title: string
        }
        Update: {
          company?: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean
          profile_id?: string
          start_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_experience_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "job_seeker_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_organization_invite: { Args: { p_token: string }; Returns: string }
      add_or_link_certification: { Args: { p_name: string }; Returns: string }
      add_or_link_skill: { Args: { p_name: string }; Returns: string }
      admin_application_thread: {
        Args: { p_application_id: string }
        Returns: string
      }
      admin_beta_testers: {
        Args: never
        Returns: {
          added_at: string
          devices: string[]
          email: string
          email_confirmed: boolean
          full_name: string
          last_seen_at: string
          last_sign_in_at: string
          note: string
          role: string
          signed_up_at: string
          store: string
          user_id: string
        }[]
      }
      ai_match_candidates_for_employer: {
        Args: { p_employer: string; p_limit?: number }
        Returns: {
          full_name: string
          headline: string
          seeker_id: string
          similarity: number
        }[]
      }
      ai_match_jobs_for_seeker: {
        Args: { p_limit?: number; p_seeker: string }
        Returns: {
          company_name: string
          job_id: string
          similarity: number
          title: string
        }[]
      }
      app_setting: { Args: { setting_name: string }; Returns: string }
      branding_included: { Args: { p_org: string }; Returns: boolean }
      cleanup_expired_test_data: { Args: never; Returns: Json }
      consume_credit: {
        Args: { p_amount?: number; p_credit_type: string }
        Returns: {
          carried: number
          credit_type: string
          employer_id: string
          period_end: string
          period_start: string
          purchased: number
          total: number | null
          updated_at: string
          used: number
        }
        SetofOptions: {
          from: "*"
          to: "employer_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      convert_to_company_account: {
        Args: { p_company_name: string }
        Returns: undefined
      }
      credit_ceiling: {
        Args: { p_carried: number; p_purchased: number; p_total: number }
        Returns: number
      }
      cv_on_file: { Args: { p_seeker: string }; Returns: boolean }
      delete_own_account: { Args: never; Returns: undefined }
      effective_plan: { Args: { p_employer: string }; Returns: string }
      email_prefs_by_token: {
        Args: { p_token: string }
        Returns: {
          job_match_email: boolean
          job_match_frequency: string
          language: string
        }[]
      }
      email_prefs_set_by_token: {
        Args: { p_frequency?: string; p_on: boolean; p_token: string }
        Returns: boolean
      }
      employer_badge_for: { Args: { p_employer: string }; Returns: boolean }
      employer_private_profile: { Args: { p_org: string }; Returns: Json }
      follow_list: {
        Args: { p_following: boolean; p_user: string }
        Returns: Json
      }
      get_app_status: { Args: never; Returns: Json }
      get_or_create_direct_message_thread: {
        Args: { p_user_id: string }
        Returns: string
      }
      get_or_create_message_thread: {
        Args: { p_application_id: string }
        Returns: string
      }
      get_or_create_post_message_thread: {
        Args: { p_post_id: string }
        Returns: string
      }
      grant_credits: {
        Args: {
          p_amount: number
          p_credit_type: string
          p_employer: string
          p_reference?: string
        }
        Returns: boolean
      }
      html_escape: { Args: { input: string }; Returns: string }
      invoke_ai_weekly_match: { Args: never; Returns: undefined }
      invoke_job_match_email: {
        Args: { p_offset?: number }
        Returns: undefined
      }
      is_employer: { Args: never; Returns: boolean }
      job_match_email_stats: {
        Args: { p_weeks?: number }
        Returns: {
          applications: number
          clicked: number
          opened: number
          sent: number
          week: string
        }[]
      }
      job_search_hits: {
        Args: { p_location?: string; p_query?: string }
        Returns: { job_id: string; score: number }[]
      }
      log_audit_event: {
        Args: {
          p_action: string
          p_actor?: string
          p_after?: Json
          p_ip?: string
          p_target_id: string
          p_target_type: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      log_job_match_click: {
        Args: { p_job_id: string; p_send_id: string }
        Returns: undefined
      }
      my_blocked_users: {
        Args: never
        Returns: {
          avatar_url: string
          blocked_at: string
          id: string
          name: string
          role: Database["public"]["Enums"]["user_role"]
        }[]
      }
      public_career_page: { Args: { p_slug: string }; Returns: Json }
      public_companies: { Args: never; Returns: Json }
      public_job: { Args: { p_id: string }; Returns: Json }
      public_jobs: {
        Args: {
          p_category?: string
          p_employer?: string
          p_employment_type?: string
          p_limit?: number
          p_location?: string
          p_location_mode?: string
          p_offset?: number
          p_q?: string
          p_sort?: string
        }
        Returns: Json
      }
      public_profile: { Args: { p_user: string }; Returns: Json }
      purge_test_data: { Args: never; Returns: Json }
      quota_window: {
        Args: { p_period: string; p_term_end: string; p_term_start: string }
        Returns: Record<string, unknown>
      }
      report_content: {
        Args: {
          p_details?: string
          p_reason: string
          p_target_id: string
          p_target_type: string
        }
        Returns: string
      }
      search_candidates: {
        Args: { p_filters?: Json; p_limit?: number; p_offset?: number }
        Returns: Json[]
      }
      search_candidates_count: { Args: { p_filters?: Json }; Returns: number }
      search_jobs: {
        Args: { p_location?: string | null; p_query?: string | null }
        Returns: Database["public"]["Tables"]["jobs"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      set_account_kind: {
        Args: { p_kind: string; p_trade_license?: string }
        Returns: undefined
      }
      set_initial_social_signup_role: {
        Args: { requested_role: Database["public"]["Enums"]["user_role"] }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      set_my_email_prefs: {
        Args: { p_frequency: string; p_on: boolean }
        Returns: undefined
      }
      skill_market_sample: {
        Args: {
          p_audience: string
          p_candidate_limit?: number
          p_employer?: string
          p_job_limit?: number
        }
        Returns: Json
      }
      sync_employer_credits: {
        Args: never
        Returns: {
          carried: number
          credit_type: string
          employer_id: string
          period_end: string
          period_start: string
          purchased: number
          total: number | null
          updated_at: string
          used: number
        }[]
        SetofOptions: {
          from: "*"
          to: "employer_credits"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sync_employer_credits_for: {
        Args: { p_employer: string }
        Returns: {
          carried: number
          credit_type: string
          employer_id: string
          period_end: string
          period_start: string
          purchased: number
          total: number | null
          updated_at: string
          used: number
        }[]
        SetofOptions: {
          from: "*"
          to: "employer_credits"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      unlock_candidate: { Args: { p_seeker: string }; Returns: boolean }
      my_private_details: {
        Args: never
        Returns: { email: string | null; phone: string | null; date_of_birth: string | null; cv_url: string | null; cv_file_name: string | null }[]
      }
      org_member_emails: {
        Args: { p_org: string }
        Returns: { user_id: string; email: string | null }[]
      }
      applicant_contacts: {
        Args: { p_seekers: string[] }
        Returns: { seeker_id: string; email: string | null; phone: string | null; cv_url: string | null }[]
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      admin_role: "owner" | "operations" | "viewer"
      application_status:
        | "submitted"
        | "under_review"
        | "shortlisted"
        | "interview"
        | "offer"
        | "rejected"
        | "hired"
      education_level:
        | "high_school"
        | "diploma"
        | "bachelors"
        | "masters"
        | "phd"
      employment_type: "full_time" | "part_time" | "contract" | "freelance"
      experience_level: "entry" | "mid" | "senior" | "executive"
      gender: "male" | "female" | "other" | "prefer_not_to_say"
      job_status: "draft" | "active" | "paused" | "closed"
      language_level: "basic" | "conversational" | "fluent" | "native"
      location_mode: "on_site" | "remote" | "hybrid"
      notice_period:
        | "immediate"
        | "15_days"
        | "1_month"
        | "2_months"
        | "3_months"
      notification_type:
        | "application_received"
        | "status_update"
        | "subscription_activated"
        | "payment_failed"
        | "subscription_canceled"
        | "broadcast"
        | "job_alert"
        | "invite_received"
        | "ai_match"
        | "interview_scheduled"
        | "quota_warning"
        | "org_invite"
      org_role: "owner" | "admin" | "recruiter" | "hiring_manager" | "viewer"
      user_role: "job_seeker" | "employer" | "admin"
      visa_status:
        | "own_visa"
        | "needs_sponsorship"
        | "transferable"
        | "visit_visa"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["active", "suspended"],
      admin_role: ["owner", "operations", "viewer"],
      application_status: [
        "submitted",
        "under_review",
        "shortlisted",
        "interview",
        "offer",
        "rejected",
        "hired",
      ],
      education_level: [
        "high_school",
        "diploma",
        "bachelors",
        "masters",
        "phd",
      ],
      employment_type: ["full_time", "part_time", "contract", "freelance"],
      experience_level: ["entry", "mid", "senior", "executive"],
      gender: ["male", "female", "other", "prefer_not_to_say"],
      job_status: ["draft", "active", "paused", "closed"],
      language_level: ["basic", "conversational", "fluent", "native"],
      location_mode: ["on_site", "remote", "hybrid"],
      notice_period: [
        "immediate",
        "15_days",
        "1_month",
        "2_months",
        "3_months",
      ],
      notification_type: [
        "application_received",
        "status_update",
        "subscription_activated",
        "payment_failed",
        "subscription_canceled",
        "broadcast",
        "job_alert",
        "invite_received",
        "ai_match",
        "interview_scheduled",
        "quota_warning",
        "org_invite",
      ],
      org_role: ["owner", "admin", "recruiter", "hiring_manager", "viewer"],
      user_role: ["job_seeker", "employer", "admin"],
      visa_status: [
        "own_visa",
        "needs_sponsorship",
        "transferable",
        "visit_visa",
      ],
    },
  },
} as const

