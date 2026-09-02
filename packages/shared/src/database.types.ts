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
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      applications: {
        Row: {
          cover_letter: string | null
          created_at: string
          id: string
          is_external: boolean
          job_id: string
          seeker_id: string
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        Insert: {
          cover_letter?: string | null
          created_at?: string
          id?: string
          is_external?: boolean
          job_id: string
          seeker_id: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          cover_letter?: string | null
          created_at?: string
          id?: string
          is_external?: boolean
          job_id?: string
          seeker_id?: string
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
      saved_searches: {
        Row: {
          category: string | null
          categories: string[] | null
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
          category?: string | null
          categories?: string[] | null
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
          category?: string | null
          categories?: string[] | null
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
      employer_profiles: {
        Row: {
          cover_image_url: string | null
          career_page_intro: string | null
          career_page_headline: string | null
          career_page_slug: string | null
          career_page_enabled: boolean
          ai_match_enabled: boolean
          intent_embedding: string | null
          intent_parsed: Json | null
          intent_parsed_at: string | null
          intent_text: string | null
          intent_answers: Json | null
          last_manual_match_at: string | null
          company_name: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          description: string | null
          email_domain_verified: boolean
          hq_location: string | null
          industry: string | null
          license_verified: boolean
          logo_url: string | null
          profile_id: string
          size: string | null
          website: string | null
        }
        Insert: {
          cover_image_url?: string | null
          career_page_intro?: string | null
          career_page_headline?: string | null
          career_page_slug?: string | null
          career_page_enabled?: boolean
          ai_match_enabled?: boolean
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          intent_answers?: Json | null
          last_manual_match_at?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          description?: string | null
          email_domain_verified?: boolean
          hq_location?: string | null
          industry?: string | null
          license_verified?: boolean
          logo_url?: string | null
          profile_id: string
          size?: string | null
          website?: string | null
        }
        Update: {
          cover_image_url?: string | null
          career_page_intro?: string | null
          career_page_headline?: string | null
          career_page_slug?: string | null
          career_page_enabled?: boolean
          ai_match_enabled?: boolean
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          intent_answers?: Json | null
          last_manual_match_at?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          description?: string | null
          email_domain_verified?: boolean
          hq_location?: string | null
          industry?: string | null
          license_verified?: boolean
          logo_url?: string | null
          profile_id?: string
          size?: string | null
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
      job_seeker_profiles: {
        Row: {
          ai_match_enabled: boolean
          intent_embedding: string | null
          intent_parsed: Json | null
          intent_parsed_at: string | null
          intent_text: string | null
          intent_answers: Json | null
          last_manual_match_at: string | null
          bio: string | null
          completeness_pct: number
          country_code: string | null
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
          linkedin_url: string | null
          location: string | null
          nationality: string | null
          notice_period: Database["public"]["Enums"]["notice_period"] | null
          phone: string | null
          profile_id: string
          total_experience_years: number | null
          visa_status: Database["public"]["Enums"]["visa_status"] | null
          website_url: string | null
          willing_to_relocate: boolean
        }
        Insert: {
          ai_match_enabled?: boolean
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          intent_answers?: Json | null
          last_manual_match_at?: string | null
          bio?: string | null
          completeness_pct?: number
          country_code?: string | null
          cv_url?: string | null
          date_of_birth?: string | null
          desired_salary?: number | null
          desired_salary_currency?: string | null
          driving_license_type?: string | null
          education_level?: Database["public"]["Enums"]["education_level"] | null
          field_of_study?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          github_url?: string | null
          has_driving_license?: boolean
          headline?: string | null
          linkedin_url?: string | null
          location?: string | null
          nationality?: string | null
          notice_period?: Database["public"]["Enums"]["notice_period"] | null
          phone?: string | null
          profile_id: string
          total_experience_years?: number | null
          visa_status?: Database["public"]["Enums"]["visa_status"] | null
          website_url?: string | null
          willing_to_relocate?: boolean
        }
        Update: {
          ai_match_enabled?: boolean
          intent_embedding?: string | null
          intent_parsed?: Json | null
          intent_parsed_at?: string | null
          intent_text?: string | null
          intent_answers?: Json | null
          last_manual_match_at?: string | null
          bio?: string | null
          completeness_pct?: number
          country_code?: string | null
          cv_url?: string | null
          date_of_birth?: string | null
          desired_salary?: number | null
          desired_salary_currency?: string | null
          driving_license_type?: string | null
          education_level?: Database["public"]["Enums"]["education_level"] | null
          field_of_study?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          github_url?: string | null
          has_driving_license?: boolean
          headline?: string | null
          linkedin_url?: string | null
          location?: string | null
          nationality?: string | null
          notice_period?: Database["public"]["Enums"]["notice_period"] | null
          phone?: string | null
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
          embedding: string | null
          embedding_updated_at: string | null
          application_deadline: string
          apply_url: string | null
          client_company_id: string | null
          category: string | null
          created_at: string
          description: string
          description_ar: string | null
          designation: string | null
          education_level_required: Database["public"]["Enums"]["education_level"] | null
          employer_id: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level: Database["public"]["Enums"]["experience_level"] | null
          experience_max: number | null
          experience_min: number | null
          gender_preference: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin: boolean
          id: string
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
          embedding?: string | null
          embedding_updated_at?: string | null
          application_deadline: string
          apply_url?: string | null
          client_company_id?: string | null
          category?: string | null
          created_at?: string
          description: string
          description_ar?: string | null
          designation?: string | null
          education_level_required?: Database["public"]["Enums"]["education_level"] | null
          employer_id: string
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level?: Database["public"]["Enums"]["experience_level"] | null
          experience_max?: number | null
          experience_min?: number | null
          gender_preference?: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin?: boolean
          id?: string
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
          embedding?: string | null
          embedding_updated_at?: string | null
          application_deadline?: string
          apply_url?: string | null
          client_company_id?: string | null
          category?: string | null
          created_at?: string
          description?: string
          description_ar?: string | null
          designation?: string | null
          education_level_required?: Database["public"]["Enums"]["education_level"] | null
          employer_id?: string
          employment_type?: Database["public"]["Enums"]["employment_type"]
          experience_level?: Database["public"]["Enums"]["experience_level"] | null
          experience_max?: number | null
          experience_min?: number | null
          gender_preference?: Database["public"]["Enums"]["gender"] | null
          hidden_by_admin?: boolean
          id?: string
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
            foreignKeyName: "jobs_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employer_profiles"
            referencedColumns: ["profile_id"]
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
        Relationships: []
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
        Relationships: []
      }
      employer_credits: {
        Row: {
          credit_type: string
          employer_id: string
          period_end: string
          period_start: string
          total: number
          updated_at: string
          used: number
        }
        Insert: {
          credit_type: string
          employer_id: string
          period_end?: string
          period_start?: string
          total?: number
          updated_at?: string
          used?: number
        }
        Update: {
          credit_type?: string
          employer_id?: string
          period_end?: string
          period_start?: string
          total?: number
          updated_at?: string
          used?: number
        }
        Relationships: []
      }
      credit_plan_allowances: {
        Row: { credit_type: string; plan: string; total: number }
        Insert: { credit_type: string; plan: string; total: number }
        Update: { credit_type?: string; plan?: string; total?: number }
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
        Relationships: []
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
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_test_data: boolean
          last_active_at: string | null
          onboarding_completed: boolean
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["account_status"]
          test_data_expires_at: string | null
          test_data_label: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_test_data?: boolean
          last_active_at?: string | null
          onboarding_completed?: boolean
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_test_data?: boolean
          last_active_at?: string | null
          onboarding_completed?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["account_status"]
          test_data_expires_at?: string | null
          test_data_label?: string | null
          updated_at?: string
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
          id: string
          image_layout: string
          image_url: string | null
          is_highlighted: boolean
          updated_at: string
        }
        Insert: {
          author_avatar_url?: string | null
          author_id: string
          author_name?: string | null
          author_role?: Database["public"]["Enums"]["user_role"]
          body: string
          created_at?: string
          id?: string
          image_layout?: string
          image_url?: string | null
          is_highlighted?: boolean
          updated_at?: string
        }
        Update: {
          author_avatar_url?: string | null
          author_id?: string
          author_name?: string | null
          author_role?: Database["public"]["Enums"]["user_role"]
          body?: string
          created_at?: string
          id?: string
          image_layout?: string
          image_url?: string | null
          is_highlighted?: boolean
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
          cancel_at_period_end: boolean
          current_period_end: string | null
          employer_id: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          billing_cycle?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          employer_id: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_cycle?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          employer_id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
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
      add_or_link_certification: { Args: { p_name: string }; Returns: string }
      add_or_link_skill: { Args: { p_name: string }; Returns: string }
      check_current_user: { Args: never; Returns: string }
      check_session_user: { Args: never; Returns: string }
      cleanup_expired_test_data: { Args: never; Returns: Json }
      delete_own_account: { Args: never; Returns: undefined }
      accept_organization_invite: { Args: { p_token: string }; Returns: string }
      sync_employer_credits: {
        Args: never
        Returns: Database["public"]["Tables"]["employer_credits"]["Row"][]
      }
      consume_credit: {
        Args: { p_credit_type: string; p_amount?: number }
        Returns: Database["public"]["Tables"]["employer_credits"]["Row"]
      }
      set_initial_social_signup_role: {
        Args: { requested_role: Database["public"]["Enums"]["user_role"] }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_or_create_message_thread: {
        Args: { p_application_id: string }
        Returns: string
      }
      get_or_create_direct_message_thread: {
        Args: { p_user_id: string }
        Returns: string
      }
      get_or_create_post_message_thread: {
        Args: { p_post_id: string }
        Returns: string
      }
      guard_profile_privileged_columns_test: { Args: never; Returns: string }
    }
    Enums: {
      account_status: "active" | "suspended"
      application_status:
        | "submitted"
        | "under_review"
        | "shortlisted"
        | "interview"
        | "offer"
        | "rejected"
        | "hired"
      education_level: "high_school" | "diploma" | "bachelors" | "masters" | "phd"
      employment_type: "full_time" | "part_time" | "contract" | "freelance"
      experience_level: "entry" | "mid" | "senior" | "executive"
      gender: "male" | "female" | "other" | "prefer_not_to_say"
      job_status: "draft" | "active" | "paused" | "closed"
      org_role: "owner" | "admin" | "recruiter" | "hiring_manager" | "viewer"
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
        | "interview_scheduled"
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
      application_status: [
        "submitted",
        "under_review",
        "shortlisted",
        "interview",
        "offer",
        "rejected",
        "hired",
      ],
      education_level: ["high_school", "diploma", "bachelors", "masters", "phd"],
      employment_type: ["full_time", "part_time", "contract", "freelance"],
      experience_level: ["entry", "mid", "senior", "executive"],
      gender: ["male", "female", "other"],
      job_status: ["draft", "active", "paused", "closed"],
      org_role: ["owner", "admin", "recruiter", "hiring_manager", "viewer"],
      language_level: ["basic", "conversational", "fluent", "native"],
      location_mode: ["on_site", "remote", "hybrid"],
      notice_period: ["immediate", "15_days", "1_month", "2_months", "3_months"],
      notification_type: [
        "application_received",
        "status_update",
        "subscription_activated",
        "payment_failed",
        "subscription_canceled",
        "broadcast",
        "job_alert",
        "invite_received",
      ],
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
