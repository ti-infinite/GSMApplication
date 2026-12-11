-- IH Credits · Quality module: the inspectors' phone wizard (pre-alerts + credits with photos),
-- rendered as a normal dashboard module under the 'credits' parent. IH (INTIH) only, never AG.
-- Access: profile 1 (ADMIN) only for now; a dedicated credits profile will be granted later with
-- two ProfileAccess rows (the 'credits' parent and this option) and GSM_QA_PROFILE_IDS on the API.
-- Run after 06-seed-menu-ih-credits.sql. Idempotent. Same columns as 06.
-- Test server qa.tecfinanzas.com -> INTIHTEST (what the local gateway uses); production NUKAK -> INTIH.
USE [INTIHTEST];   -- production: USE [INTIH];
SET NOCOUNT ON;

DECLARE @parent INT = (SELECT TOP 1 IdMenuOption FROM db_ms.MenuOptions WHERE IdObject = 'credits');
IF @parent IS NULL
BEGIN
    INSERT INTO db_ms.MenuOptions (IdObject, Description, Section, Icon, Route, IsNew, IdParent)
    VALUES ('credits', 'Credits', 'menu', 'credit-card', NULL, 0, NULL);
    SET @parent = SCOPE_IDENTITY();
END

IF NOT EXISTS (SELECT 1 FROM db_ms.MenuOptions WHERE IdObject = 'credits-quality')
    INSERT INTO db_ms.MenuOptions (IdObject, Description, Section, Icon, Route, IsNew, IdParent)
    VALUES ('credits-quality', 'Quality', 'menu', 'camera', '/dashboard/credits/quality', 1, @parent);

DECLARE @option INT = (SELECT IdMenuOption FROM db_ms.MenuOptions WHERE IdObject = 'credits-quality');

-- Profile 1 must see the parent too (03-seed already grants it; this is idempotent insurance).
IF NOT EXISTS (SELECT 1 FROM db_ms.ProfileAccess WHERE IdProfile = 1 AND IdMenuOption = @parent)
    INSERT INTO db_ms.ProfileAccess (IdProfile, IdMenuOption, HasAccess) VALUES (1, @parent, 1);
IF NOT EXISTS (SELECT 1 FROM db_ms.ProfileAccess WHERE IdProfile = 1 AND IdMenuOption = @option)
    INSERT INTO db_ms.ProfileAccess (IdProfile, IdMenuOption, HasAccess) VALUES (1, @option, 1);

SELECT m.IdMenuOption, m.IdObject, m.Description, m.Route, m.IdParent, a.IdProfile, a.HasAccess
FROM db_ms.MenuOptions m LEFT JOIN db_ms.ProfileAccess a ON a.IdMenuOption = m.IdMenuOption
WHERE m.IdObject IN ('credits', 'credits-quality');
