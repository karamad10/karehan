-- More CV formats.
--
-- PDF and Word covered most of the market but still turned away real CVs:
-- OpenDocument from LibreOffice, RTF from older Office and from most CV
-- builders' "compatible" export, and plain text. All four open in the system
-- browser on the viewer side exactly as .doc already does, so accepting them
-- costs nothing and refusing them costs a candidate their application.
--
-- The bucket stays the server-side backstop: a client that lies about the type
-- still cannot store something else here.
update storage.buckets
set allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.oasis.opendocument.text',
      'application/rtf',
      'text/rtf',
      'text/plain'
    ]
where id = 'cvs';
