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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_gen_events: {
        Row: {
          created_at: string
          id: string
          ip: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip: string
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string
        }
        Relationships: []
      }
      analytics_counters: {
        Row: {
          id: string
          name: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          updated_at?: string
          value?: number
        }
        Update: {
          id?: string
          name?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      app_profiles: {
        Row: {
          account_type: string
          created_at: string
          display_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: string
          created_at?: string
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          description: string | null
          is_published: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          is_published?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          description?: string | null
          is_published?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      b2b_agents: {
        Row: {
          agency_name: string
          approved_at: string | null
          approved_by: string | null
          city: string
          cnic: string
          created_at: string
          dts_licence_no: string | null
          email: string
          id: string
          ntn: string | null
          owner_name: string
          role: string
          status: string
          updated_at: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          agency_name: string
          approved_at?: string | null
          approved_by?: string | null
          city: string
          cnic: string
          created_at?: string
          dts_licence_no?: string | null
          email: string
          id?: string
          ntn?: string | null
          owner_name: string
          role?: string
          status?: string
          updated_at?: string
          user_id: string
          whatsapp: string
        }
        Update: {
          agency_name?: string
          approved_at?: string | null
          approved_by?: string | null
          city?: string
          cnic?: string
          created_at?: string
          dts_licence_no?: string | null
          email?: string
          id?: string
          ntn?: string | null
          owner_name?: string
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: []
      }
      b2b_pulse: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          media_type: string
          media_url: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          media_type?: string
          media_url?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          media_type?: string
          media_url?: string | null
          title?: string
        }
        Relationships: []
      }
      b2b_rates: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          currency: string
          id: string
          is_published: boolean
          notes: string | null
          price: number | null
          seed_key: string | null
          sort_order: number
          subtitle: string | null
          title: string
          unit_label: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_published?: boolean
          notes?: string | null
          price?: number | null
          seed_key?: string | null
          sort_order?: number
          subtitle?: string | null
          title: string
          unit_label?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_published?: boolean
          notes?: string | null
          price?: number | null
          seed_key?: string | null
          sort_order?: number
          subtitle?: string | null
          title?: string
          unit_label?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      b2b_requests: {
        Row: {
          admin_last_notified_at: string | null
          admin_reminder_count: number
          admin_seen_at: string | null
          agent_id: string
          agent_last_notified_at: string | null
          agent_reminder_count: number
          agent_seen_at: string | null
          created_at: string
          destination_country: string | null
          details: NonNullable<Json>
          id: string
          notes: string | null
          quote_amount: number | null
          quote_currency: string
          quote_text: string | null
          quoted_at: string | null
          return_date: string | null
          route_from: string | null
          route_to: string | null
          service_type: string
          status: string
          title: string | null
          travel_date: string | null
          travellers_count: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_last_notified_at?: string | null
          admin_reminder_count?: number
          admin_seen_at?: string | null
          agent_id: string
          agent_last_notified_at?: string | null
          agent_reminder_count?: number
          agent_seen_at?: string | null
          created_at?: string
          destination_country?: string | null
          details?: NonNullable<Json>
          id?: string
          notes?: string | null
          quote_amount?: number | null
          quote_currency?: string
          quote_text?: string | null
          quoted_at?: string | null
          return_date?: string | null
          route_from?: string | null
          route_to?: string | null
          service_type: string
          status?: string
          title?: string | null
          travel_date?: string | null
          travellers_count?: number | null
          updated_at?: string
        }
        Update: {
          admin_last_notified_at?: string | null
          admin_reminder_count?: number
          admin_seen_at?: string | null
          agent_id?: string
          agent_last_notified_at?: string | null
          agent_reminder_count?: number
          agent_seen_at?: string | null
          created_at?: string
          destination_country?: string | null
          details?: NonNullable<Json>
          id?: string
          notes?: string | null
          quote_amount?: number | null
          quote_currency?: string
          quote_text?: string | null
          quoted_at?: string | null
          return_date?: string | null
          route_from?: string | null
          route_to?: string | null
          service_type?: string
          status?: string
          title?: string | null
          travel_date?: string | null
          travellers_count?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_requests_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "b2b_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      blogs: {
        Row: {
          country: string | null
          cover_image: string | null
          created_at: string
          id: string
          is_published: boolean
          query: string
          sections: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          cover_image?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          query: string
          sections?: NonNullable<Json>
          title: string
        }
        Update: {
          country?: string | null
          cover_image?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          query?: string
          sections?: NonNullable<Json>
          title?: string
        }
        Relationships: []
      }
      business_invitations: {
        Row: {
          charges: string
          country: string
          created_at: string
          id: string
          notes: string | null
          requirements: string | null
          service_text: string
          source_file: string | null
          source_page: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          charges?: string
          country: string
          created_at?: string
          id?: string
          notes?: string | null
          requirements?: string | null
          service_text: string
          source_file?: string | null
          source_page?: number | null
          status?: string
        }
        Update: {
          charges?: string
          country?: string
          created_at?: string
          id?: string
          notes?: string | null
          requirements?: string | null
          service_text?: string
          source_file?: string | null
          source_page?: number | null
          status?: string
        }
        Relationships: []
      }
      country_leads: {
        Row: {
          created_at: string
          first_name: string
          id: string
          last_name: string
          passport_number: string
          phone: string
          source_type: string
          target_country: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name: string
          id?: string
          last_name: string
          passport_number: string
          phone: string
          source_type: string
          target_country: string
        }
        Update: {
          created_at?: string
          first_name?: string
          id?: string
          last_name?: string
          passport_number?: string
          phone?: string
          source_type?: string
          target_country?: string
        }
        Relationships: []
      }
      customer_consents: {
        Row: {
          accepted_at: string
          consent_version: string
          customer_id: string
          id: string
          privacy_ack: boolean
          quote_id: string
          refund_option_c_ack: boolean
          request_id: string
          visa_no_guarantee_ack: boolean
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_version?: string
          customer_id: string
          id?: string
          privacy_ack: boolean
          quote_id: string
          refund_option_c_ack: boolean
          request_id: string
          visa_no_guarantee_ack: boolean
        }
        Update: {
          accepted_at?: string
          consent_version?: string
          customer_id?: string
          id?: string
          privacy_ack?: boolean
          quote_id?: string
          refund_option_c_ack?: boolean
          request_id?: string
          visa_no_guarantee_ack?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "customer_consents_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: true
            referencedRelation: "customer_quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_consents_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_documents: {
        Row: {
          created_at: string
          doc_type: string
          file_name: string | null
          id: string
          mime_type: string | null
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number | null
          status: string
          storage_path: string | null
          traveller_id: string
          updated_at: string
          uploaded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          request_id: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          status?: string
          storage_path?: string | null
          traveller_id: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Update: {
          created_at?: string
          doc_type?: string
          file_name?: string | null
          id?: string
          mime_type?: string | null
          request_id?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          status?: string
          storage_path?: string | null
          traveller_id?: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_documents_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_documents_traveller_id_fkey"
            columns: ["traveller_id"]
            isOneToOne: false
            referencedRelation: "customer_request_travellers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_ledger: {
        Row: {
          amount_pkr: number
          claim_id: string | null
          created_at: string
          created_by: string | null
          entry_type: string
          id: string
          note: string | null
          receipt_no: string
          reference: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          claim_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_type: string
          id?: string
          note?: string | null
          receipt_no?: string
          reference: string
          request_id: string
        }
        Update: {
          amount_pkr?: number
          claim_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_type?: string
          id?: string
          note?: string | null
          receipt_no?: string
          reference?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_ledger_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "customer_payment_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_payment_claims: {
        Row: {
          amount_pkr: number
          created_at: string
          customer_id: string
          hold_until: string | null
          id: string
          method: string
          purpose: string
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sender_name: string
          status: string
          transaction_date: string
          transaction_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          created_at?: string
          customer_id: string
          hold_until?: string | null
          id?: string
          method: string
          purpose?: string
          request_id: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_name: string
          status?: string
          transaction_date: string
          transaction_ref: string
          updated_at?: string
        }
        Update: {
          amount_pkr?: number
          created_at?: string
          customer_id?: string
          hold_until?: string | null
          id?: string
          method?: string
          purpose?: string
          request_id?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_name?: string
          status?: string
          transaction_date?: string
          transaction_ref?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_payment_claims_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_profiles: {
        Row: {
          city: string | null
          created_at: string
          email: string | null
          full_name: string
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          updated_at?: string
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      customer_quote_lines: {
        Row: {
          amount_pkr: number
          detail: string | null
          id: string
          label: string
          quote_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          detail?: string | null
          id?: string
          label: string
          quote_id: string
          sort_order?: number
        }
        Update: {
          amount_pkr?: number
          detail?: string | null
          id?: string
          label?: string
          quote_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_quote_lines_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "customer_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_quotes: {
        Row: {
          accepted_at: string | null
          advance_pkr: number
          balance_pkr: number | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          distance_madinah: string | null
          distance_makkah: string | null
          exclusions: string | null
          hotel_madinah: string | null
          hotel_makkah: string | null
          id: string
          inclusions: string | null
          notes: string | null
          request_id: string
          sent_at: string
          status: string
          total_pkr: number
          valid_until: string
          version: number
          ziyarat_included: boolean
          ziyarat_notes: string | null
          ziyarat_price_sar: number | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          advance_pkr: number
          balance_pkr?: never
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          distance_madinah?: string | null
          distance_makkah?: string | null
          exclusions?: string | null
          hotel_madinah?: string | null
          hotel_makkah?: string | null
          id?: string
          inclusions?: string | null
          notes?: string | null
          request_id: string
          sent_at?: string
          status?: string
          total_pkr: number
          valid_until: string
          version: number
          ziyarat_included?: boolean
          ziyarat_notes?: string | null
          ziyarat_price_sar?: number | null
        }
        Update: {
          accepted_at?: string | null
          advance_pkr?: number
          balance_pkr?: never
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          distance_madinah?: string | null
          distance_makkah?: string | null
          exclusions?: string | null
          hotel_madinah?: string | null
          hotel_makkah?: string | null
          id?: string
          inclusions?: string | null
          notes?: string | null
          request_id?: string
          sent_at?: string
          status?: string
          total_pkr?: number
          valid_until?: string
          version?: number
          ziyarat_included?: boolean
          ziyarat_notes?: string | null
          ziyarat_price_sar?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_quotes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_refunds: {
        Row: {
          amount_pkr: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          ledger_id: string | null
          proposed_by: string | null
          reason: string
          request_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          ledger_id?: string | null
          proposed_by?: string | null
          reason: string
          request_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_pkr?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          ledger_id?: string | null
          proposed_by?: string | null
          reason?: string
          request_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_refunds_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "customer_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_refunds_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "customer_receipts"
            referencedColumns: ["ledger_id"]
          },
          {
            foreignKeyName: "customer_refunds_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_reminders: {
        Row: {
          auto_key: string | null
          body: string | null
          channel: string
          created_at: string
          created_by: string | null
          id: string
          remind_at: string
          request_id: string
          seen_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          auto_key?: string | null
          body?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          remind_at: string
          request_id: string
          seen_at?: string | null
          status?: string
          title: string
        }
        Update: {
          auto_key?: string | null
          body?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          remind_at?: string
          request_id?: string
          seen_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_reminders_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_request_travellers: {
        Row: {
          created_at: string
          full_name: string
          id: string
          relation: string
          request_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          relation: string
          request_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          relation?: string
          request_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_request_travellers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_requests: {
        Row: {
          advance_hold_until: string | null
          budget_pkr: number | null
          created_at: string
          customer_id: string
          destination: string | null
          details: NonNullable<Json>
          id: string
          notes: string | null
          reference: string
          return_date: string | null
          service_type: string
          status: string
          travel_date: string | null
          travellers_count: number
          updated_at: string
          ziyarat_included: boolean
          ziyarat_price_sar: number | null
        }
        ComputedFields: never
        Insert: {
          advance_hold_until?: string | null
          budget_pkr?: number | null
          created_at?: string
          customer_id: string
          destination?: string | null
          details?: NonNullable<Json>
          id?: string
          notes?: string | null
          reference?: string
          return_date?: string | null
          service_type: string
          status?: string
          travel_date?: string | null
          travellers_count: number
          updated_at?: string
          ziyarat_included?: boolean
          ziyarat_price_sar?: number | null
        }
        Update: {
          advance_hold_until?: string | null
          budget_pkr?: number | null
          created_at?: string
          customer_id?: string
          destination?: string | null
          details?: NonNullable<Json>
          id?: string
          notes?: string | null
          reference?: string
          return_date?: string | null
          service_type?: string
          status?: string
          travel_date?: string | null
          travellers_count?: number
          updated_at?: string
          ziyarat_included?: boolean
          ziyarat_price_sar?: number | null
        }
        Relationships: []
      }
      customer_reviews: {
        Row: {
          body: string | null
          created_at: string
          customer_id: string
          id: string
          rating: number
          request_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          customer_id: string
          id?: string
          rating: number
          request_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          rating?: number
          request_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_reviews_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_support_messages: {
        Row: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          read_at: string | null
          request_id: string
          sender: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          read_at?: string | null
          request_id: string
          sender: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          read_at?: string | null
          request_id?: string
          sender?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_support_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_trip_details: {
        Row: {
          airport_name: string | null
          baggage_info: string | null
          created_at: string
          daily_program: string | null
          driver_name: string | null
          driver_phone: string | null
          driver_vehicle: string | null
          emergency_note: string | null
          flight_day_preview: boolean
          flight_departure_at: string | null
          flight_info: string | null
          flight_number: string | null
          flight_return_at: string | null
          hotel_madinah: string | null
          hotel_madinah_address: string | null
          hotel_madinah_maps_url: string | null
          hotel_makkah: string | null
          hotel_makkah_address: string | null
          hotel_makkah_maps_url: string | null
          leave_home_at: string | null
          request_id: string
          return_leave_hotel_at: string | null
          route_from: string | null
          route_to: string | null
          terminal: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          airport_name?: string | null
          baggage_info?: string | null
          created_at?: string
          daily_program?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_vehicle?: string | null
          emergency_note?: string | null
          flight_day_preview?: boolean
          flight_departure_at?: string | null
          flight_info?: string | null
          flight_number?: string | null
          flight_return_at?: string | null
          hotel_madinah?: string | null
          hotel_madinah_address?: string | null
          hotel_madinah_maps_url?: string | null
          hotel_makkah?: string | null
          hotel_makkah_address?: string | null
          hotel_makkah_maps_url?: string | null
          leave_home_at?: string | null
          request_id: string
          return_leave_hotel_at?: string | null
          route_from?: string | null
          route_to?: string | null
          terminal?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          airport_name?: string | null
          baggage_info?: string | null
          created_at?: string
          daily_program?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_vehicle?: string | null
          emergency_note?: string | null
          flight_day_preview?: boolean
          flight_departure_at?: string | null
          flight_info?: string | null
          flight_number?: string | null
          flight_return_at?: string | null
          hotel_madinah?: string | null
          hotel_madinah_address?: string | null
          hotel_madinah_maps_url?: string | null
          hotel_makkah?: string | null
          hotel_makkah_address?: string | null
          hotel_makkah_maps_url?: string | null
          leave_home_at?: string | null
          request_id?: string
          return_leave_hotel_at?: string | null
          route_from?: string | null
          route_to?: string | null
          terminal?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_trip_details_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_vault_documents: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          kind: string
          mime_type: string | null
          note: string | null
          request_id: string
          size_bytes: number | null
          storage_path: string
          traveller_id: string | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          kind: string
          mime_type?: string | null
          note?: string | null
          request_id: string
          size_bytes?: number | null
          storage_path: string
          traveller_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: string
          mime_type?: string | null
          note?: string | null
          request_id?: string
          size_bytes?: number | null
          storage_path?: string
          traveller_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_vault_documents_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_vault_documents_traveller_id_fkey"
            columns: ["traveller_id"]
            isOneToOne: false
            referencedRelation: "customer_request_travellers"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          agent_id: string | null
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          agent_id?: string | null
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "b2b_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_packages: {
        Row: {
          country: string
          created_at: string
          duration_text: string | null
          id: string
          inclusions: NonNullable<Json>
          itinerary: NonNullable<Json>
          notes: string | null
          price_text: string | null
          source_file: string | null
          source_page: number | null
          status: string
          title: string
          travel_dates: string | null
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          duration_text?: string | null
          id?: string
          inclusions?: NonNullable<Json>
          itinerary?: NonNullable<Json>
          notes?: string | null
          price_text?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          title: string
          travel_dates?: string | null
        }
        Update: {
          country?: string
          created_at?: string
          duration_text?: string | null
          id?: string
          inclusions?: NonNullable<Json>
          itinerary?: NonNullable<Json>
          notes?: string | null
          price_text?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          title?: string
          travel_dates?: string | null
        }
        Relationships: []
      }
      tourist_visas: {
        Row: {
          charges: string
          country: string
          created_at: string
          documents: string | null
          duration_options: string | null
          id: string
          notes: string | null
          payment_options: string | null
          processing_time: string | null
          source_file: string | null
          source_page: number | null
          status: string
          visa_type: string
        }
        ComputedFields: never
        Insert: {
          charges?: string
          country: string
          created_at?: string
          documents?: string | null
          duration_options?: string | null
          id?: string
          notes?: string | null
          payment_options?: string | null
          processing_time?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          visa_type: string
        }
        Update: {
          charges?: string
          country?: string
          created_at?: string
          documents?: string | null
          duration_options?: string | null
          id?: string
          notes?: string | null
          payment_options?: string | null
          processing_time?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          visa_type?: string
        }
        Relationships: []
      }
      umrah_packages: {
        Row: {
          airline: string
          created_at: string
          currency: string
          departure_city: string
          departure_date: string | null
          duplicate_note: string | null
          flights: NonNullable<Json>
          id: string
          madinah_distance: string
          madinah_hotel: string
          madinah_nights: number | null
          makkah_distance: string
          makkah_hotel: string
          makkah_nights: number | null
          notes: string | null
          pkg_no: string
          poster_no: string | null
          price_double: number
          price_quad: number
          price_sharing: number
          price_triple: number
          return_date: string | null
          route: string
          source_file: string
          source_page: number | null
          source_ref: string | null
          status: string
          total_nights: number | null
        }
        ComputedFields: never
        Insert: {
          airline: string
          created_at?: string
          currency?: string
          departure_city?: string
          departure_date?: string | null
          duplicate_note?: string | null
          flights?: NonNullable<Json>
          id?: string
          madinah_distance?: string
          madinah_hotel: string
          madinah_nights?: number | null
          makkah_distance?: string
          makkah_hotel: string
          makkah_nights?: number | null
          notes?: string | null
          pkg_no: string
          poster_no?: string | null
          price_double: number
          price_quad: number
          price_sharing: number
          price_triple: number
          return_date?: string | null
          route: string
          source_file: string
          source_page?: number | null
          source_ref?: string | null
          status?: string
          total_nights?: number | null
        }
        Update: {
          airline?: string
          created_at?: string
          currency?: string
          departure_city?: string
          departure_date?: string | null
          duplicate_note?: string | null
          flights?: NonNullable<Json>
          id?: string
          madinah_distance?: string
          madinah_hotel?: string
          madinah_nights?: number | null
          makkah_distance?: string
          makkah_hotel?: string
          makkah_nights?: number | null
          notes?: string | null
          pkg_no?: string
          poster_no?: string | null
          price_double?: number
          price_quad?: number
          price_sharing?: number
          price_triple?: number
          return_date?: string | null
          route?: string
          source_file?: string
          source_page?: number | null
          source_ref?: string | null
          status?: string
          total_nights?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      work_demands: {
        Row: {
          advance_payment: string | null
          benefits: string | null
          charges: string
          country: string
          created_at: string
          eligibility: string | null
          experience: string | null
          id: string
          job_title: string
          notes: string | null
          requirements: string | null
          salary_text: string | null
          source_file: string | null
          source_page: number | null
          status: string
          total_cost: string | null
          vacancies: number | null
        }
        ComputedFields: never
        Insert: {
          advance_payment?: string | null
          benefits?: string | null
          charges?: string
          country: string
          created_at?: string
          eligibility?: string | null
          experience?: string | null
          id?: string
          job_title: string
          notes?: string | null
          requirements?: string | null
          salary_text?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          total_cost?: string | null
          vacancies?: number | null
        }
        Update: {
          advance_payment?: string | null
          benefits?: string | null
          charges?: string
          country?: string
          created_at?: string
          eligibility?: string | null
          experience?: string | null
          id?: string
          job_title?: string
          notes?: string | null
          requirements?: string | null
          salary_text?: string | null
          source_file?: string | null
          source_page?: number | null
          status?: string
          total_cost?: string | null
          vacancies?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      customer_receipts: {
        Row: {
          amount_pkr: number | null
          claim_id: string | null
          entry_type: string | null
          issued_at: string | null
          ledger_id: string | null
          method: string | null
          note: string | null
          receipt_no: string | null
          reference: string | null
          request_id: string | null
          sender_name: string | null
          transaction_date: string | null
          transaction_ref: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "customer_ledger_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "customer_payment_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "customer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_customer_quote: {
        Args: {
          p_privacy_ack: boolean
          p_quote_id: string
          p_refund_ack: boolean
          p_visa_ack: boolean
        }
        Returns: {
          accepted_at: string | null
          advance_pkr: number
          balance_pkr: number | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          distance_madinah: string | null
          distance_makkah: string | null
          exclusions: string | null
          hotel_madinah: string | null
          hotel_makkah: string | null
          id: string
          inclusions: string | null
          notes: string | null
          request_id: string
          sent_at: string
          status: string
          total_pkr: number
          valid_until: string
          version: number
          ziyarat_included: boolean
          ziyarat_notes: string | null
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_quotes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_cancel_reminder: {
        Args: { p_reminder_id: string }
        Returns: {
          auto_key: string | null
          body: string | null
          channel: string
          created_at: string
          created_by: string | null
          id: string
          remind_at: string
          request_id: string
          seen_at: string | null
          status: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_reminders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_complete_request: {
        Args: { p_request_id: string }
        Returns: {
          advance_hold_until: string | null
          budget_pkr: number | null
          created_at: string
          customer_id: string
          destination: string | null
          details: NonNullable<Json>
          id: string
          notes: string | null
          reference: string
          return_date: string | null
          service_type: string
          status: string
          travel_date: string | null
          travellers_count: number
          updated_at: string
          ziyarat_included: boolean
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_create_reminder: {
        Args: {
          p_body: string
          p_remind_at: string
          p_request_id: string
          p_title: string
        }
        Returns: {
          auto_key: string | null
          body: string | null
          channel: string
          created_at: string
          created_by: string | null
          id: string
          remind_at: string
          request_id: string
          seen_at: string | null
          status: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_reminders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_decide_refund: {
        Args: { p_approve: boolean; p_refund_id: string }
        Returns: {
          amount_pkr: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          ledger_id: string | null
          proposed_by: string | null
          reason: string
          request_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_refunds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_propose_refund: {
        Args: { p_amount_pkr: number; p_reason: string; p_request_id: string }
        Returns: {
          amount_pkr: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          ledger_id: string | null
          proposed_by: string | null
          reason: string
          request_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_refunds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_register_vault_document: {
        Args: {
          p_file_name: string
          p_kind: string
          p_mime_type: string
          p_note?: string
          p_request_id: string
          p_size_bytes: number
          p_storage_path: string
          p_traveller_id: string
        }
        Returns: {
          created_at: string
          file_name: string | null
          id: string
          kind: string
          mime_type: string | null
          note: string | null
          request_id: string
          size_bytes: number | null
          storage_path: string
          traveller_id: string | null
          updated_at: string
          uploaded_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_vault_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_reject_payment: {
        Args: { p_claim_id: string; p_reason: string }
        Returns: {
          amount_pkr: number
          created_at: string
          customer_id: string
          hold_until: string | null
          id: string
          method: string
          purpose: string
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sender_name: string
          status: string
          transaction_date: string
          transaction_ref: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_payment_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_reply_support_message: {
        Args: { p_body: string; p_request_id: string }
        Returns: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          read_at: string | null
          request_id: string
          sender: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_support_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_review_document: {
        Args: { p_decision: string; p_document_id: string; p_reason?: string }
        Returns: {
          created_at: string
          doc_type: string
          file_name: string | null
          id: string
          mime_type: string | null
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number | null
          status: string
          storage_path: string | null
          traveller_id: string
          updated_at: string
          uploaded_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_send_customer_quote: {
        Args: {
          p_distance_madinah: string
          p_distance_makkah: string
          p_exclusions: string
          p_hotel_madinah: string
          p_hotel_makkah: string
          p_inclusions: string
          p_lines: Json
          p_notes: string
          p_request_id: string
          p_valid_until: string
        }
        Returns: {
          accepted_at: string | null
          advance_pkr: number
          balance_pkr: number | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          distance_madinah: string | null
          distance_makkah: string | null
          exclusions: string | null
          hotel_madinah: string | null
          hotel_makkah: string | null
          id: string
          inclusions: string | null
          notes: string | null
          request_id: string
          sent_at: string
          status: string
          total_pkr: number
          valid_until: string
          version: number
          ziyarat_included: boolean
          ziyarat_notes: string | null
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_quotes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_customer_request_status: {
        Args: { p_request_id: string; p_status: string }
        Returns: {
          advance_hold_until: string | null
          budget_pkr: number | null
          created_at: string
          customer_id: string
          destination: string | null
          details: NonNullable<Json>
          id: string
          notes: string | null
          reference: string
          return_date: string | null
          service_type: string
          status: string
          travel_date: string | null
          travellers_count: number
          updated_at: string
          ziyarat_included: boolean
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_review_status: {
        Args: { p_review_id: string; p_status: string }
        Returns: {
          body: string | null
          created_at: string
          customer_id: string
          id: string
          rating: number
          request_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_trip_details: {
        Args: { p_details: Json; p_request_id: string }
        Returns: {
          airport_name: string | null
          baggage_info: string | null
          created_at: string
          daily_program: string | null
          driver_name: string | null
          driver_phone: string | null
          driver_vehicle: string | null
          emergency_note: string | null
          flight_day_preview: boolean
          flight_departure_at: string | null
          flight_info: string | null
          flight_number: string | null
          flight_return_at: string | null
          hotel_madinah: string | null
          hotel_madinah_address: string | null
          hotel_madinah_maps_url: string | null
          hotel_makkah: string | null
          hotel_makkah_address: string | null
          hotel_makkah_maps_url: string | null
          leave_home_at: string | null
          request_id: string
          return_leave_hotel_at: string | null
          route_from: string | null
          route_to: string | null
          terminal: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_trip_details"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_verify_payment: {
        Args: {
          p_bank_amount_pkr: number
          p_bank_reference: string
          p_claim_id: string
        }
        Returns: {
          amount_pkr: number
          claim_id: string | null
          created_at: string
          created_by: string | null
          entry_type: string
          id: string
          note: string | null
          receipt_no: string
          reference: string
          request_id: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_ledger"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      b2b_mark_agent_seen: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      current_account_type: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_b2b_agent_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      customer_mark_reminder_seen: {
        Args: { p_reminder_id: string }
        Returns: {
          auto_key: string | null
          body: string | null
          channel: string
          created_at: string
          created_by: string | null
          id: string
          remind_at: string
          request_id: string
          seen_at: string | null
          status: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_reminders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_refresh_document_status: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      customer_required_doc_types: {
        Args: { p_relation: string; p_service_type: string }
        Returns: string[]
      }
      customer_send_support_message: {
        Args: { p_body: string; p_category: string; p_request_id: string }
        Returns: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          read_at: string | null
          request_id: string
          sender: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_support_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_submit_review: {
        Args: { p_body: string; p_rating: number; p_request_id: string }
        Returns: {
          body: string | null
          created_at: string
          customer_id: string
          id: string
          rating: number
          request_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decline_customer_quote: {
        Args: { p_quote_id: string }
        Returns: {
          accepted_at: string | null
          advance_pkr: number
          balance_pkr: number | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          distance_madinah: string | null
          distance_makkah: string | null
          exclusions: string | null
          hotel_madinah: string | null
          hotel_makkah: string | null
          id: string
          inclusions: string | null
          notes: string | null
          request_id: string
          sent_at: string
          status: string
          total_pkr: number
          valid_until: string
          version: number
          ziyarat_included: boolean
          ziyarat_notes: string | null
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_quotes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_customer_profile: {
        Args: { p_city?: string; p_full_name: string; p_whatsapp?: string }
        Returns: {
          city: string | null
          created_at: string
          email: string | null
          full_name: string
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_counter: { Args: { counter_name: string }; Returns: number }
      is_approved_b2b_agent: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_b2b_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_customer: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_support_read: { Args: { p_request_id: string }; Returns: number }
      register_document_upload: {
        Args: {
          p_doc_type: string
          p_file_name: string
          p_mime_type: string
          p_request_id: string
          p_size_bytes: number
          p_storage_path: string
          p_traveller_id: string
        }
        Returns: {
          created_at: string
          doc_type: string
          file_name: string | null
          id: string
          mime_type: string | null
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number | null
          status: string
          storage_path: string | null
          traveller_id: string
          updated_at: string
          uploaded_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_customer_request: {
        Args: {
          p_budget_pkr: number
          p_destination: string
          p_details?: Json
          p_notes: string
          p_return_date: string
          p_service_type: string
          p_travel_date: string
          p_travellers: Json
        }
        Returns: {
          advance_hold_until: string | null
          budget_pkr: number | null
          created_at: string
          customer_id: string
          destination: string | null
          details: NonNullable<Json>
          id: string
          notes: string | null
          reference: string
          return_date: string | null
          service_type: string
          status: string
          travel_date: string | null
          travellers_count: number
          updated_at: string
          ziyarat_included: boolean
          ziyarat_price_sar: number | null
        }
        SetofOptions: {
          from: "*"
          to: "customer_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_payment_claim: {
        Args: {
          p_amount_pkr: number
          p_method: string
          p_purpose?: string
          p_request_id: string
          p_sender_name: string
          p_transaction_date: string
          p_transaction_ref: string
        }
        Returns: {
          amount_pkr: number
          created_at: string
          customer_id: string
          hold_until: string | null
          id: string
          method: string
          purpose: string
          request_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sender_name: string
          status: string
          transaction_date: string
          transaction_ref: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customer_payment_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
