-- NOTIFY is delivered only on commit; identical scopes coalesce per transaction.
-- Never publish record contents, financial values, names or credentials.
CREATE OR REPLACE FUNCTION estatedesk_workspace_changed() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  previous_row jsonb;
  current_row jsonb;
  row_data jsonb;
  scope_id text;
BEGIN
  IF TG_OP <> 'INSERT' THEN previous_row := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN current_row := to_jsonb(NEW); END IF;
  IF TG_OP = 'UPDATE' AND (previous_row - 'lastSeenAt' - 'updatedAt') = (current_row - 'lastSeenAt' - 'updatedAt') THEN
    RETURN NULL;
  END IF;
  FOREACH row_data IN ARRAY ARRAY[previous_row, current_row] LOOP
    IF row_data IS NULL THEN CONTINUE; END IF;
    scope_id := COALESCE(row_data->>'orgId', row_data->>'scopeOrgId');
    IF TG_TABLE_NAME = 'Organization' THEN scope_id := row_data->>'id'; END IF;
    IF TG_TABLE_NAME IN ('JobApplication', 'ProviderJobPayment', 'ProviderReview') THEN
      SELECT "orgId" INTO scope_id FROM "ServiceJob" WHERE id = row_data->>'jobId';
    END IF;
    IF scope_id IS NOT NULL THEN
      PERFORM pg_notify('estatedesk_workspace', 'org:' || scope_id);
    END IF;
    scope_id := COALESCE(row_data->>'userId', row_data->>'assigneeId');
    IF TG_TABLE_NAME = 'User' THEN scope_id := row_data->>'id'; END IF;
    IF TG_TABLE_NAME IN ('JobApplication', 'ProviderReview') THEN
      SELECT "userId" INTO scope_id FROM "ServiceProvider" WHERE id = row_data->>'providerId';
    ELSIF TG_TABLE_NAME IN ('ServiceJob', 'ProviderJobPayment') THEN
      IF TG_TABLE_NAME = 'ServiceJob' THEN
        SELECT "userId" INTO scope_id FROM "ServiceProvider" WHERE id = row_data->>'providerId';
      ELSE
        SELECT provider."userId" INTO scope_id FROM "ServiceProvider" provider JOIN "ServiceJob" job ON job."providerId" = provider.id WHERE job.id = row_data->>'jobId';
      END IF;
    END IF;
    IF scope_id IS NOT NULL THEN
      PERFORM pg_notify('estatedesk_workspace', 'user:' || scope_id);
    END IF;
  END LOOP;
  IF TG_TABLE_NAME = 'ServiceJob' THEN PERFORM pg_notify('estatedesk_workspace', 'marketplace'); END IF;
  PERFORM pg_notify('estatedesk_workspace', 'platform');
  RETURN NULL;
END;
$$;

-- Add tables introduced after the original trigger inventory. Audit, session,
-- and transport tables stay out of the inventory because reads can write them.
DO $$
DECLARE scoped_table text;
BEGIN
  FOREACH scoped_table IN ARRAY ARRAY[
    'CrmActivity',
    'OrgManagementApproval', 'CollectionPromise', 'LeaseRenewal',
    'StaffHandover', 'RecruitmentJob', 'RecruitmentApplication',
    'VacancyInquiry', 'DemoCommunication', 'DataExportRequest'
  ] LOOP
    IF to_regclass(format('%I', scoped_table)) IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgrelid = to_regclass(format('%I', scoped_table))
        AND tgname = 'estatedesk_workspace_change'
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER estatedesk_workspace_change AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION estatedesk_workspace_changed()',
        scoped_table
      );
    END IF;
  END LOOP;
END;
$$;

CREATE FUNCTION estatedesk_support_changed() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  row_data jsonb;
  owner_id text;
  previous_row jsonb;
  current_row jsonb;
BEGIN
  IF TG_OP <> 'INSERT' THEN previous_row := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN current_row := to_jsonb(NEW); END IF;
  FOREACH row_data IN ARRAY ARRAY[previous_row, current_row] LOOP
    IF row_data IS NULL THEN CONTINUE; END IF;
    IF TG_TABLE_NAME = 'SupportTicket' THEN
      owner_id := row_data->>'ownerId';
    ELSE
      SELECT "ownerId" INTO owner_id FROM "SupportTicket" WHERE id = row_data->>'ticketId';
    END IF;
    IF owner_id IS NOT NULL THEN PERFORM pg_notify('estatedesk_workspace', 'user:' || owner_id); END IF;
  END LOOP;
  PERFORM pg_notify('estatedesk_workspace', 'platform');
  RETURN NULL;
END;
$$;

CREATE TRIGGER estatedesk_workspace_change AFTER INSERT OR UPDATE OR DELETE ON "SupportTicket"
FOR EACH ROW EXECUTE FUNCTION estatedesk_support_changed();
CREATE TRIGGER estatedesk_workspace_change AFTER INSERT OR UPDATE OR DELETE ON "SupportReply"
FOR EACH ROW EXECUTE FUNCTION estatedesk_support_changed();
