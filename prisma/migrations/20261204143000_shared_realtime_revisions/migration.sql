-- Scope, topic and transaction revision only. The shard avoids a single platform-wide write lock.
CREATE TABLE "WorkspaceRevision" (
  scope text NOT NULL,
  topic text NOT NULL,
  shard smallint NOT NULL,
  revision bigint NOT NULL,
  PRIMARY KEY (scope, topic, shard)
);

CREATE FUNCTION estatedesk_publish_revision(scope_key text, changed_table text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  change_topic text;
  transaction_revision bigint := txid_current();
BEGIN
  change_topic := CASE
    WHEN changed_table IN ('Unit', 'Property', 'Building', 'PropertyAmenity', 'LandlordPropertyAssignment', 'LandlordUnitAssignment') THEN 'inventory'
    WHEN changed_table IN ('Lease', 'LeaseRenewal', 'Tenant', 'LeaseSignatureEnvelope', 'MoveOutNotice') THEN 'leasing'
    WHEN changed_table IN ('Payment', 'PaymentAllocation', 'Receipt', 'WaterBill', 'RentCharge', 'MeterReading', 'TaxCharge', 'Subscription') THEN 'billing'
    WHEN changed_table IN ('IssueTicket', 'Inspection', 'InspectionReport', 'ServiceJob', 'JobApplication', 'ProviderJobPayment', 'ProviderReview') THEN 'work'
    WHEN changed_table IN ('Notification', 'SupportTicket', 'SupportReply') THEN 'messages'
    ELSE 'general'
  END;
  INSERT INTO "WorkspaceRevision" (scope, topic, shard, revision)
  VALUES (scope_key, change_topic, (transaction_revision % CASE WHEN scope_key = 'platform' THEN 64 WHEN scope_key LIKE 'org:%' THEN 8 ELSE 2 END)::smallint, transaction_revision)
  ON CONFLICT (scope, topic, shard) DO UPDATE SET revision = EXCLUDED.revision
    WHERE "WorkspaceRevision".revision <> EXCLUDED.revision;
  PERFORM pg_notify('estatedesk_workspace', scope_key || '|' || change_topic);
END;
$$;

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
      PERFORM estatedesk_publish_revision('org:' || scope_id, TG_TABLE_NAME);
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
      PERFORM estatedesk_publish_revision('user:' || scope_id, TG_TABLE_NAME);
    END IF;
  END LOOP;
  IF TG_TABLE_NAME = 'ServiceJob' THEN PERFORM estatedesk_publish_revision('marketplace', TG_TABLE_NAME); END IF;
  PERFORM estatedesk_publish_revision('platform', TG_TABLE_NAME);
  RETURN NULL;
END;
$$;

-- Portfolio children inherit organization scope through Property rather than
-- carrying orgId themselves. Publish identifiers only, after committed writes.
CREATE OR REPLACE FUNCTION estatedesk_portfolio_workspace_changed() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  previous_row jsonb;
  current_row jsonb;
  row_data jsonb;
  scope_id text;
BEGIN
  IF TG_OP <> 'INSERT' THEN previous_row := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN current_row := to_jsonb(NEW); END IF;
  IF TG_OP = 'UPDATE' AND (previous_row - 'updatedAt') = (current_row - 'updatedAt') THEN RETURN NULL; END IF;
  FOREACH row_data IN ARRAY ARRAY[previous_row, current_row] LOOP
    IF row_data IS NULL THEN CONTINUE; END IF;
    IF TG_TABLE_NAME = 'MeterReading' THEN
      SELECT property."orgId" INTO scope_id FROM "Property" property
      JOIN "Unit" unit ON unit."propertyId" = property.id WHERE unit.id = row_data->>'unitId';
    ELSE
      SELECT "orgId" INTO scope_id FROM "Property" WHERE id = row_data->>'propertyId';
    END IF;
    IF scope_id IS NOT NULL THEN PERFORM estatedesk_publish_revision('org:' || scope_id, TG_TABLE_NAME); END IF;
  END LOOP;
  PERFORM estatedesk_publish_revision('platform', TG_TABLE_NAME);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION estatedesk_support_changed() RETURNS trigger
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
    IF owner_id IS NOT NULL THEN PERFORM estatedesk_publish_revision('user:' || owner_id, TG_TABLE_NAME); END IF;
  END LOOP;
  PERFORM estatedesk_publish_revision('platform', TG_TABLE_NAME);
  RETURN NULL;
END;
$$;

