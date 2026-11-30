// One answer of the workspace's agent, asked from inside a call. It may not ask for a permission there:
// on the phone nobody could read what it wants to run, so the answer is no.
export async function answered(api, chat, message) {
  const said = [];
  try {
    for await (const event of api.stream({ agent: "auto", chat, message })) {
      if (event.kind === "ask") api.answer(chat, event.id, false).catch(() => {});
      if (event.kind === "text" || event.kind === "error") said.push(event.text);
    }
  } catch (problem) {
    said.push(problem.message);
  }
  return said.join("").trim() || "…";
}
