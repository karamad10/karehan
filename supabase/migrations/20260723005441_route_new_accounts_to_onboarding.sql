-- Onboarding was previously not used by the mobile auth guard, so every
-- existing account still has the default false value. Preserve the current
-- experience for those accounts; users created after this migration remain
-- false until they finish the role-specific setup wizard.
update public.profiles
set onboarding_completed = true
where onboarding_completed = false;
