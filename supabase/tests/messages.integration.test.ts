import { makeUser, postJob } from "./helpers";

async function applyToJob(
  seeker: Awaited<ReturnType<typeof makeUser>>,
  jobId: string,
) {
  const { error } = await seeker.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: seeker.id });
  expect(error).toBeNull();
  const { data } = await seeker.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId)
    .single();
  return data!.id as string;
}

it("participants can exchange messages; non-participants cannot read or send", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const outsider = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  const { error: sendErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "Hello!" });
  expect(sendErr).toBeNull();

  const { data: empView } = await emp.client
    .from("messages")
    .select("body, sender_id")
    .eq("application_id", applicationId);
  expect(empView!.some((m: any) => m.body === "Hello!")).toBe(true);

  const { error: replyErr } = await emp.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "Hi, thanks!" });
  expect(replyErr).toBeNull();

  const { data: leak } = await outsider.client
    .from("messages")
    .select("id")
    .eq("application_id", applicationId);
  expect(leak ?? []).toEqual([]);

  const { error: intrudeErr } = await outsider.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: outsider.id, body: "let me in" });
  expect(intrudeErr).not.toBeNull();

  const { error: forgeErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "spoofed" });
  expect(forgeErr).not.toBeNull();

  const { error: emptyErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "   " });
  expect(emptyErr).not.toBeNull();
});

it("only the recipient can mark a message read", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  const { data: inserted } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "read me" })
    .select("id")
    .single();
  const messageId = inserted!.id as string;

  await seeker.client.from("messages").update({ read_at: new Date().toISOString() }).eq("id", messageId);
  const { data: stillUnread } = await emp.client.from("messages").select("read_at").eq("id", messageId).single();
  expect(stillUnread!.read_at).toBeNull();

  await emp.client.from("messages").update({ read_at: new Date().toISOString() }).eq("id", messageId);
  const { data: nowRead } = await emp.client.from("messages").select("read_at").eq("id", messageId).single();
  expect(nowRead!.read_at).not.toBeNull();
});

it("a recipient cannot overwrite message body via the read update", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  const { data: inserted } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "original" })
    .select("id")
    .single();
  const messageId = inserted!.id as string;

  // recipient (employer) tries to tamper with the body — must be rejected by the column-lock trigger
  const { error: tamperErr } = await emp.client
    .from("messages")
    .update({ body: "tampered" })
    .eq("id", messageId);
  expect(tamperErr).not.toBeNull();

  // body is unchanged
  const { data: still } = await emp.client.from("messages").select("body").eq("id", messageId).single();
  expect(still!.body).toBe("original");

  // but marking read still works
  const { error: readErr } = await emp.client
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", messageId);
  expect(readErr).toBeNull();
});

it("sending a message notifies the other participant with role + ids", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  // seeker -> employer
  await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "Is this still open?" });

  const { data: empNotifs } = await emp.client
    .from("notifications")
    .select("type, data")
    .eq("user_id", emp.id);
  expect(
    empNotifs!.some(
      (n: any) =>
        n.type === "message_received" &&
        n.data.applicationId === applicationId &&
        n.data.jobId === jobId &&
        n.data.recipientRole === "employer",
    ),
  ).toBe(true);

  // employer -> seeker
  await emp.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "Yes it is!" });

  const { data: seekerNotifs } = await seeker.client
    .from("notifications")
    .select("type, data")
    .eq("user_id", seeker.id);
  expect(
    seekerNotifs!.some(
      (n: any) =>
        n.type === "message_received" &&
        n.data.applicationId === applicationId &&
        n.data.jobId === jobId &&
        n.data.recipientRole === "job_seeker",
    ),
  ).toBe(true);
});
