UPDATE "OutreachDraft"
SET "status" = CASE "status"
  WHEN 'NEEDS_REVIEW' THEN 'draft'
  WHEN 'APPROVED' THEN 'approved'
  WHEN 'REJECTED' THEN 'rejected'
  ELSE "status"
END;
