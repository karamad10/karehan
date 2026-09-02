drop extension if exists "pg_net";

create extension if not exists "pg_net" with schema "public";

drop trigger if exists "client_companies_set_updated_at" on "public"."client_companies";

drop policy "org admins add client companies" on "public"."client_companies";

drop policy "org admins edit client companies" on "public"."client_companies";

drop policy "org admins remove client companies" on "public"."client_companies";

drop policy "org reads client companies" on "public"."client_companies";

revoke delete on table "public"."client_companies" from "anon";

revoke insert on table "public"."client_companies" from "anon";

revoke references on table "public"."client_companies" from "anon";

revoke select on table "public"."client_companies" from "anon";

revoke trigger on table "public"."client_companies" from "anon";

revoke truncate on table "public"."client_companies" from "anon";

revoke update on table "public"."client_companies" from "anon";

revoke delete on table "public"."client_companies" from "authenticated";

revoke insert on table "public"."client_companies" from "authenticated";

revoke references on table "public"."client_companies" from "authenticated";

revoke select on table "public"."client_companies" from "authenticated";

revoke trigger on table "public"."client_companies" from "authenticated";

revoke truncate on table "public"."client_companies" from "authenticated";

revoke update on table "public"."client_companies" from "authenticated";

revoke delete on table "public"."client_companies" from "service_role";

revoke insert on table "public"."client_companies" from "service_role";

revoke references on table "public"."client_companies" from "service_role";

revoke select on table "public"."client_companies" from "service_role";

revoke trigger on table "public"."client_companies" from "service_role";

revoke truncate on table "public"."client_companies" from "service_role";

revoke update on table "public"."client_companies" from "service_role";

alter table "public"."client_companies" drop constraint "client_companies_contact_email_check";

alter table "public"."client_companies" drop constraint "client_companies_contact_name_check";

alter table "public"."client_companies" drop constraint "client_companies_contact_phone_check";

alter table "public"."client_companies" drop constraint "client_companies_created_by_fkey";

alter table "public"."client_companies" drop constraint "client_companies_industry_check";

alter table "public"."client_companies" drop constraint "client_companies_name_check";

alter table "public"."client_companies" drop constraint "client_companies_notes_check";

alter table "public"."client_companies" drop constraint "client_companies_organization_id_fkey";

alter table "public"."client_companies" drop constraint "client_companies_status_check";

alter table "public"."client_companies" drop constraint "client_companies_website_check";

alter table "public"."jobs" drop constraint "jobs_client_company_id_fkey";

alter table "public"."client_companies" drop constraint "client_companies_pkey";

drop index if exists "public"."client_companies_org_idx";

drop index if exists "public"."client_companies_pkey";

drop index if exists "public"."jobs_client_company_idx";

drop index if exists "public"."posts_created_at_idx";

drop table "public"."client_companies";

alter type "public"."gender" rename to "gender__old_version_to_be_dropped";

create type "public"."gender" as enum ('male', 'female', 'other');

alter table "public"."job_seeker_profiles" alter column gender type "public"."gender" using gender::text::"public"."gender";

alter table "public"."jobs" alter column gender_preference type "public"."gender" using gender_preference::text::"public"."gender";

drop type "public"."gender__old_version_to_be_dropped";

alter table "public"."jobs" drop column "client_company_id";


