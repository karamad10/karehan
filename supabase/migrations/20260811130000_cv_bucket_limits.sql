-- Server-side enforcement of the CV upload constraints (audit #7): the client
-- validates PDF + 10 MB, but client validation is bypassable, so cap the bucket
-- too. The `cvs` bucket previously had no size or MIME restriction.
update storage.buckets
set file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = array['application/pdf']
where id = 'cvs';
