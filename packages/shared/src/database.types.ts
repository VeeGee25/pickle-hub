
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"id": number,"reason": string | null,"target_id": string | null,"target_table": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"target_id"?: string | null,"target_table": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"target_id"?: string | null,"target_table"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocked_users": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocked_users_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocked_users_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"icon": string,"id": string,"is_active": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"category_attributes": {
                  Row: {
                    "category_id": string,"created_at": string,"id": string,"is_filterable": boolean,"is_required": boolean,"key": string,"label": string,"max_value": number | null,"min_value": number | null,"options": Json | null,"sort_order": number,"type": Database["public"]['Enums']["attribute_type"],"unit": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"id"?: string,"is_filterable"?: boolean,"is_required"?: boolean,"key": string,"label": string,"max_value"?: number | null,"min_value"?: number | null,"options"?: Json | null,"sort_order"?: number,"type": Database["public"]['Enums']["attribute_type"],"unit"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"id"?: string,"is_filterable"?: boolean,"is_required"?: boolean,"key"?: string,"label"?: string,"max_value"?: number | null,"min_value"?: number | null,"options"?: Json | null,"sort_order"?: number,"type"?: Database["public"]['Enums']["attribute_type"],"unit"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "category_attributes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "buyer_id": string,"buyer_last_read_at": string,"created_at": string,"id": string,"last_message_at": string | null,"last_message_preview": string | null,"last_message_sender_id": string | null,"listing_id": string | null,"seller_id": string,"seller_last_read_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"buyer_last_read_at"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"last_message_preview"?: string | null,"last_message_sender_id"?: string | null,"listing_id"?: string | null,"seller_id": string,"seller_last_read_at"?: string
                  }
                  Update: {
                    "buyer_id"?: string,"buyer_last_read_at"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"last_message_preview"?: string | null,"last_message_sender_id"?: string | null,"listing_id"?: string | null,"seller_id"?: string,"seller_last_read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_images": {
                  Row: {
                    "created_at": string,"height": number | null,"id": string,"listing_id": string,"position": number,"storage_path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"listing_id": string,"position": number,"storage_path": string,"width"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"listing_id"?: string,"position"?: number,"storage_path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "attributes": NonNullable<Json>,"brand_id": string | null,"brand_other": string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"created_at": string,"delivery_options": (string)[],"description": string,"id": string,"is_featured": boolean,"is_negotiable": boolean,"location_id": string,"model": string | null,"price_php": number,"published_at": string | null,"removed_reason": string | null,"search_tsv": unknown,"seller_id": string,"status": Database["public"]['Enums']["listing_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attributes"?: NonNullable<Json>,"brand_id"?: string | null,"brand_other"?: string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"created_at"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_featured"?: boolean,"is_negotiable"?: boolean,"location_id": string,"model"?: string | null,"price_php": number,"published_at"?: string | null,"removed_reason"?: string | null,"search_tsv"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "attributes"?: NonNullable<Json>,"brand_id"?: string | null,"brand_other"?: string | null,"category_id"?: string,"condition"?: Database["public"]['Enums']["listing_condition"],"created_at"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_featured"?: boolean,"is_negotiable"?: boolean,"location_id"?: string,"model"?: string | null,"price_php"?: number,"published_at"?: string | null,"removed_reason"?: string | null,"search_tsv"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["location_kind"],"name": string,"province": string | null,"psgc_code": string,"region": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["location_kind"],"name": string,"province"?: string | null,"psgc_code": string,"region": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["location_kind"],"name"?: string,"province"?: string | null,"psgc_code"?: string,"region"?: string
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "body": string | null,"conversation_id": string,"created_at": string,"id": string,"image_path": string | null,"kind": Database["public"]['Enums']["message_kind"],"offer_id": string | null,"sender_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"conversation_id": string,"created_at"?: string,"id"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["message_kind"],"offer_id"?: string | null,"sender_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"conversation_id"?: string,"created_at"?: string,"id"?: string,"image_path"?: string | null,"kind"?: Database["public"]['Enums']["message_kind"],"offer_id"?: string | null,"sender_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "marketing": boolean,"messages": boolean,"offers": boolean,"reviews": boolean,"transactions": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "marketing"?: boolean,"messages"?: boolean,"offers"?: boolean,"reviews"?: boolean,"transactions"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "marketing"?: boolean,"messages"?: boolean,"offers"?: boolean,"reviews"?: boolean,"transactions"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"category": Database["public"]['Enums']["notification_category"],"created_at": string,"data": NonNullable<Json>,"id": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"category": Database["public"]['Enums']["notification_category"],"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"category"?: Database["public"]['Enums']["notification_category"],"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"offers": {
                  Row: {
                    "amount_php": number,"buyer_id": string,"conversation_id": string,"created_at": string,"expires_at": string,"id": string,"listing_id": string,"made_by": Database["public"]['Enums']["offer_party"],"parent_offer_id": string | null,"responded_at": string | null,"seller_id": string,"status": Database["public"]['Enums']["offer_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_php": number,"buyer_id": string,"conversation_id": string,"created_at"?: string,"expires_at"?: string,"id"?: string,"listing_id": string,"made_by": Database["public"]['Enums']["offer_party"],"parent_offer_id"?: string | null,"responded_at"?: string | null,"seller_id": string,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Update: {
                    "amount_php"?: number,"buyer_id"?: string,"conversation_id"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"listing_id"?: string,"made_by"?: Database["public"]['Enums']["offer_party"],"parent_offer_id"?: string | null,"responded_at"?: string | null,"seller_id"?: string,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "offers_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_parent_offer_id_fkey"
      columns: ["parent_offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string | null,"created_at": string,"display_name": string | null,"id": string,"location_id": string | null,"rating_avg": number,"rating_count": number,"status": Database["public"]['Enums']["account_status"],"updated_at": string,"username": string | null,"username_changed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"location_id"?: string | null,"rating_avg"?: number,"rating_count"?: number,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"username"?: string | null,"username_changed_at"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"location_id"?: string | null,"rating_avg"?: number,"rating_count"?: number,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"username"?: string | null,"username_changed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "conversation_id": string | null,"created_at": string,"details": string | null,"id": string,"listing_id": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"review_id": string | null,"status": Database["public"]['Enums']["report_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id"?: string | null,"created_at"?: string,"details"?: string | null,"id"?: string,"listing_id"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"review_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"updated_at"?: string
                  }
                  Update: {
                    "conversation_id"?: string | null,"created_at"?: string,"details"?: string | null,"id"?: string,"listing_id"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"review_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"hidden_reason": string | null,"id": string,"listing_title": string,"rating": number,"reviewee_id": string,"reviewee_role": Database["public"]['Enums']["offer_party"],"reviewer_id": string,"status": Database["public"]['Enums']["review_status"],"transaction_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"hidden_reason"?: string | null,"id"?: string,"listing_title": string,"rating": number,"reviewee_id": string,"reviewee_role": Database["public"]['Enums']["offer_party"],"reviewer_id": string,"status"?: Database["public"]['Enums']["review_status"],"transaction_id": string,"updated_at"?: string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"hidden_reason"?: string | null,"id"?: string,"listing_title"?: string,"rating"?: number,"reviewee_id"?: string,"reviewee_role"?: Database["public"]['Enums']["offer_party"],"reviewer_id"?: string,"status"?: Database["public"]['Enums']["review_status"],"transaction_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_reviewee_id_fkey"
      columns: ["reviewee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "agreed_price_php": number,"buyer_confirmed_at": string | null,"buyer_id": string,"cancel_reason": string | null,"cancelled_by": string | null,"completed_at": string | null,"conversation_id": string | null,"created_at": string,"dispute_reason": string | null,"disputed_by": string | null,"id": string,"listing_id": string,"meetup_at": string | null,"meetup_details": string | null,"method": Database["public"]['Enums']["transaction_method"] | null,"offer_id": string | null,"payment_reference": string | null,"seller_confirmed_at": string | null,"seller_id": string,"status": Database["public"]['Enums']["transaction_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_price_php": number,"buyer_confirmed_at"?: string | null,"buyer_id": string,"cancel_reason"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"dispute_reason"?: string | null,"disputed_by"?: string | null,"id"?: string,"listing_id": string,"meetup_at"?: string | null,"meetup_details"?: string | null,"method"?: Database["public"]['Enums']["transaction_method"] | null,"offer_id"?: string | null,"payment_reference"?: string | null,"seller_confirmed_at"?: string | null,"seller_id": string,"status"?: Database["public"]['Enums']["transaction_status"],"updated_at"?: string
                  }
                  Update: {
                    "agreed_price_php"?: number,"buyer_confirmed_at"?: string | null,"buyer_id"?: string,"cancel_reason"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"dispute_reason"?: string | null,"disputed_by"?: string | null,"id"?: string,"listing_id"?: string,"meetup_at"?: string | null,"meetup_details"?: string | null,"method"?: Database["public"]['Enums']["transaction_method"] | null,"offer_id"?: string | null,"payment_reference"?: string | null,"seller_confirmed_at"?: string | null,"seller_id"?: string,"status"?: Database["public"]['Enums']["transaction_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_disputed_by_fkey"
      columns: ["disputed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: true
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "listing_cards": {
                  Row: {
                    "brand_id": string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"cover_path": string | null,"created_at": string,"id": string,"is_featured": boolean,"is_negotiable": boolean,"location_id": string,"location_name": string,"location_province": string | null,"price_php": number,"published_at": string | null,"seller_id": string,"status": Database["public"]['Enums']["listing_status"],"title": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "listings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_delete_category_attribute":
{ Args: { "_id": string }; Returns: undefined
                           },
"admin_list_users":
{ Args: { "_limit"?: number,"_offset"?: number,"_query"?: string,"_status"?: Database["public"]['Enums']["account_status"] }; Returns: {
              "created_at": string,"display_name": string,"email": string,"id": string,"is_admin": boolean,"last_sign_in_at": string,"listings_count": number,"open_reports": number,"rating_avg": number,"rating_count": number,"status": Database["public"]['Enums']["account_status"],"total_count": number,"username": string
            }[]
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_remove_listing":
{ Args: { "_listing_id": string,"_reason": string }; Returns: undefined
                           },
"admin_reported_conversation":
{ Args: { "_report_id": string }; Returns: {
              "body": string,"created_at": string,"has_image": boolean,"id": string,"kind": Database["public"]['Enums']["message_kind"],"sender_id": string,"sender_name": string
            }[]
                           },
"admin_require_text":
{ Args: { "_min": number,"_value": string,"_what": string }; Returns: string
                           },
"admin_resolve_transaction":
{ Args: { "_note": string,"_outcome": Database["public"]['Enums']["transaction_status"],"_transaction_id": string }; Returns: undefined
                           },
"admin_restore_listing":
{ Args: { "_listing_id": string,"_note": string }; Returns: Database["public"]['Enums']["listing_status"]
                           },
"admin_save_brand":
{ Args: { "_id": string,"_is_active": boolean,"_name": string }; Returns: string
                           },
"admin_save_category":
{ Args: { "_icon": string,"_id": string,"_is_active": boolean,"_name": string,"_slug": string,"_sort_order": number }; Returns: string
                           },
"admin_save_category_attribute":
{ Args: { "_category_id": string,"_id": string,"_is_filterable": boolean,"_is_required": boolean,"_key": string,"_label": string,"_max_value": number,"_min_value": number,"_options": Json,"_sort_order": number,"_type": Database["public"]['Enums']["attribute_type"],"_unit": string }; Returns: string
                           },
"admin_set_listing_featured":
{ Args: { "_featured": boolean,"_listing_id": string }; Returns: undefined
                           },
"admin_set_review_status":
{ Args: { "_reason": string,"_review_id": string,"_status": Database["public"]['Enums']["review_status"] }; Returns: undefined
                           },
"admin_set_user_status":
{ Args: { "_reason": string,"_status": Database["public"]['Enums']["account_status"],"_user_id": string }; Returns: undefined
                           },
"admin_update_report":
{ Args: { "_note"?: string,"_report_id": string,"_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_user_detail":
{ Args: { "_user_id": string }; Returns: Json
                           },
"append_message":
{ Args: { "_body"?: string,"_conversation_id": string,"_image_path"?: string,"_kind": Database["public"]['Enums']["message_kind"],"_offer_id"?: string,"_sender_id": string }; Returns: {
              "body": string | null,
"conversation_id": string,
"created_at": string,
"id": string,
"image_path": string | null,
"kind": Database["public"]['Enums']["message_kind"],
"offer_id": string | null,
"sender_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"block_status":
{ Args: { "_user_id": string }; Returns: {
              "blocked": boolean,"blocked_by_me": boolean
            }[]
                           },
"block_user":
{ Args: { "_user_id": string }; Returns: undefined
                           },
"can_access_message_image":
{ Args: { "_for_upload": boolean,"_name": string }; Returns: boolean
                           },
"cancel_pending_offers":
{ Args: { "_except"?: string,"_listing_id": string }; Returns: undefined
                           },
"cancel_transaction":
{ Args: { "_reason": string,"_transaction_id": string }; Returns: undefined
                           },
"confirm_transaction":
{ Args: { "_transaction_id": string }; Returns: Database["public"]['Enums']["transaction_status"]
                           },
"delete_account_data":
{ Args: { "_user_id": string }; Returns: Json
                           },
"display_name_of":
{ Args: { "_user_id": string }; Returns: string
                           },
"dispute_transaction":
{ Args: { "_reason": string,"_transaction_id": string }; Returns: undefined
                           },
"escape_like":
{ Args: { "_value": string }; Returns: string
                           },
"expire_stale_offers":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"format_php":
{ Args: { "_amount": number }; Returns: string
                           },
"get_or_create_conversation":
{ Args: { "_listing_id": string }; Returns: string
                           },
"has_role":
{ Args: { "_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_blocked_between":
{ Args: { "_a": string,"_b": string }; Returns: boolean
                           },
"is_conversation_participant":
{ Args: { "_conversation_id": string }; Returns: boolean
                           },
"is_moderator":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_username_available":
{ Args: { "_username": string }; Returns: boolean
                           },
"list_my_conversations":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"last_message_at": string,"last_message_preview": string,"last_message_sender_id": string,"listing_cover_path": string,"listing_id": string,"listing_price_php": number,"listing_status": Database["public"]['Enums']["listing_status"],"listing_title": string,"my_role": Database["public"]['Enums']["offer_party"],"other_avatar_path": string,"other_display_name": string,"other_last_read_at": string,"other_user_id": string,"other_username": string,"unread_count": number
            }[]
                           },
"lock_my_transaction":
{ Args: { "_transaction_id": string }; Returns: {
              "agreed_price_php": number,
"buyer_confirmed_at": string | null,
"buyer_id": string,
"cancel_reason": string | null,
"cancelled_by": string | null,
"completed_at": string | null,
"conversation_id": string | null,
"created_at": string,
"dispute_reason": string | null,
"disputed_by": string | null,
"id": string,
"listing_id": string,
"meetup_at": string | null,
"meetup_details": string | null,
"method": Database["public"]['Enums']["transaction_method"] | null,
"offer_id": string | null,
"payment_reference": string | null,
"seller_confirmed_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["transaction_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "transactions"
        isOneToOne: true
        isSetofReturn: false
      } },
"make_offer":
{ Args: { "_amount": number,"_listing_id": string }; Returns: {
              "amount_php": number,
"buyer_id": string,
"conversation_id": string,
"created_at": string,
"expires_at": string,
"id": string,
"listing_id": string,
"made_by": Database["public"]['Enums']["offer_party"],
"parent_offer_id": string | null,
"responded_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["offer_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "offers"
        isOneToOne: true
        isSetofReturn: false
      } },
"mark_conversation_read":
{ Args: { "_conversation_id": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "_ids"?: (string)[] }; Returns: undefined
                           },
"my_unread_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "messages": number,"notifications": number
            }[]
                           },
"notify_user":
{ Args: { "_body": string,"_category": Database["public"]['Enums']["notification_category"],"_data"?: Json,"_title": string,"_user_id": string }; Returns: undefined
                           },
"publish_listing":
{ Args: { "_listing_id": string }; Returns: undefined
                           },
"recommended_listings":
{ Args: { "_limit"?: number }; Returns: {
              "brand_id": string | null,
"category_id": string,
"condition": Database["public"]['Enums']["listing_condition"],
"cover_path": string | null,
"created_at": string,
"id": string,
"is_featured": boolean,
"is_negotiable": boolean,
"location_id": string,
"location_name": string,
"location_province": string | null,
"price_php": number,
"published_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["listing_status"],
"title": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "listing_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"refresh_rating":
{ Args: { "_user_id": string }; Returns: undefined
                           },
"register_push_token":
{ Args: { "_platform": string,"_token": string }; Returns: undefined
                           },
"require_active_user":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"require_admin":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"respond_to_offer":
{ Args: { "_action": string,"_counter_amount"?: number,"_offer_id": string }; Returns: string
                           },
"search_listings":
{ Args: { "_attributes"?: Json,"_brand_ids"?: (string)[],"_category_id"?: string,"_conditions"?: (Database["public"]['Enums']["listing_condition"])[],"_limit"?: number,"_location_id"?: string,"_max_price"?: number,"_min_price"?: number,"_offset"?: number,"_province"?: string,"_query"?: string,"_sort"?: string }; Returns: {
              "brand_id": string | null,
"category_id": string,
"condition": Database["public"]['Enums']["listing_condition"],
"cover_path": string | null,
"created_at": string,
"id": string,
"is_featured": boolean,
"is_negotiable": boolean,
"location_id": string,
"location_name": string,
"location_province": string | null,
"price_php": number,
"published_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["listing_status"],
"title": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "listing_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_suggestions":
{ Args: { "_query": string }; Returns: {
              "kind": string,"label": string,"ref_id": string
            }[]
                           },
"send_message":
{ Args: { "_body"?: string,"_conversation_id": string,"_image_path"?: string }; Returns: {
              "body": string | null,
"conversation_id": string,
"created_at": string,
"id": string,
"image_path": string | null,
"kind": Database["public"]['Enums']["message_kind"],
"offer_id": string | null,
"sender_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_listing_status":
{ Args: { "_listing_id": string,"_status": Database["public"]['Enums']["listing_status"] }; Returns: undefined
                           },
"submit_report":
{ Args: { "_details"?: string,"_reason": Database["public"]['Enums']["report_reason"],"_target_id": string,"_target_type": string }; Returns: string
                           },
"submit_review":
{ Args: { "_comment"?: string,"_rating": number,"_transaction_id": string }; Returns: {
              "comment": string | null,
"created_at": string,
"hidden_reason": string | null,
"id": string,
"listing_title": string,
"rating": number,
"reviewee_id": string,
"reviewee_role": Database["public"]['Enums']["offer_party"],
"reviewer_id": string,
"status": Database["public"]['Enums']["review_status"],
"transaction_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "reviews"
        isOneToOne: true
        isSetofReturn: false
      } },
"sync_listing_images":
{ Args: { "_images": Json,"_listing_id": string }; Returns: (string)[]
                           },
"unblock_user":
{ Args: { "_user_id": string }; Returns: undefined
                           },
"unregister_push_token":
{ Args: { "_token": string }; Returns: undefined
                           },
"update_transaction_arrangement":
{ Args: { "_details"?: string,"_meetup_at"?: string,"_method": Database["public"]['Enums']["transaction_method"],"_transaction_id": string }; Returns: undefined
                           },
"write_audit_log":
{ Args: { "_action": string,"_after"?: Json,"_before"?: Json,"_reason"?: string,"_target_id": string,"_target_table": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"suspended"|"deleted","app_role": "admin"|"moderator","attribute_type": "text"|"number"|"select"|"boolean","listing_condition": "brand_new"|"like_new"|"good"|"fair"|"heavily_used","listing_status": "draft"|"active"|"reserved"|"sold"|"archived"|"removed","location_kind": "city"|"municipality","message_kind": "text"|"image"|"offer"|"system","notification_category": "messages"|"offers"|"transactions"|"reviews"|"system","offer_party": "buyer"|"seller","offer_status": "pending"|"accepted"|"declined"|"countered"|"withdrawn"|"expired"|"cancelled","report_reason": "counterfeit"|"prohibited_item"|"scam"|"harassment"|"spam"|"inappropriate"|"other","report_status": "open"|"reviewing"|"resolved"|"dismissed","review_status": "published"|"hidden","transaction_method": "meetup"|"pickup"|"courier"|"direct","transaction_status": "reserved"|"arrangement_pending"|"completed"|"cancelled"|"disputed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["active", "suspended", "deleted"],"app_role": ["admin", "moderator"],"attribute_type": ["text", "number", "select", "boolean"],"listing_condition": ["brand_new", "like_new", "good", "fair", "heavily_used"],"listing_status": ["draft", "active", "reserved", "sold", "archived", "removed"],"location_kind": ["city", "municipality"],"message_kind": ["text", "image", "offer", "system"],"notification_category": ["messages", "offers", "transactions", "reviews", "system"],"offer_party": ["buyer", "seller"],"offer_status": ["pending", "accepted", "declined", "countered", "withdrawn", "expired", "cancelled"],"report_reason": ["counterfeit", "prohibited_item", "scam", "harassment", "spam", "inappropriate", "other"],"report_status": ["open", "reviewing", "resolved", "dismissed"],"review_status": ["published", "hidden"],"transaction_method": ["meetup", "pickup", "courier", "direct"],"transaction_status": ["reserved", "arrangement_pending", "completed", "cancelled", "disputed"]
          }
        }
} as const
