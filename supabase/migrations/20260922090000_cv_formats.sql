-- CVs may be Word documents, not only PDFs.
--
-- The bucket allowed `application/pdf` alone, and the picker matched it, so a
-- candidate whose CV was a .doc or .docx could not attach one at all — in a
-- market where a large share of CVs are still mailed as Word files. The size
-- cap is unchanged; this only widens the accepted types, and the bucket stays
-- the server-side backstop for a client that lies about the type.
update storage.buckets
set allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
where id = 'cvs';
