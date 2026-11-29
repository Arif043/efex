// Files for the agent: chosen, dropped on the chat or pasted. They wait above the message field,
// already on the server, until the message is sent. chat.files holds them as { file, name, url }:
// name is what the server calls the file, empty while it uploads; url shows a picture.
export async function addFiles(chat, files) {
  const added = [...files].map((file) => ({ file, name: "", url: file.type.startsWith("image/") ? URL.createObjectURL(file) : "" }));
  chat.files = [...chat.files, ...added];
  for (const item of added) {
    await chat.api.attach(chat.state.id, item.file).then(({ name }) => { item.name = name; })
      .catch((error) => { removeFile(chat, item); chat.notice = `${item.file.name}: ${error.message}`; });
  }
  chat.requestUpdate();
}

export function removeFile(chat, item) {
  chat.files = chat.files.filter((other) => other !== item);
}

// A new chat has a new folder on the server: what waits here is sent there again.
export function moved(chat) {
  const files = chat.files.map((item) => item.file);
  chat.files = [];
  return addFiles(chat, files);
}

export const pending = (chat) => chat.files.some((item) => !item.name);

// The names for the message that is being sent. Nothing waits afterwards.
export function take(chat) {
  const names = chat.files.map((item) => item.name).filter(Boolean);
  chat.files = [];
  return names;
}
