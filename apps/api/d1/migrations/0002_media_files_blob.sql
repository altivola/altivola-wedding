-- Raw bytes instead of base64 text: about 25% less space for the same photos.
-- Rows in wedding_media move here the first time they are read.
CREATE TABLE media_files (
  key TEXT PRIMARY KEY NOT NULL,
  bytes BLOB NOT NULL
) STRICT;
