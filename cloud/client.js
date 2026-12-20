const boom = (() => {
  const { endpoint, project, fn } = window.boomConfig;
  const client = new Appwrite.Client()
    .setEndpoint(endpoint)
    .setProject(project);
  const account = new Appwrite.Account(client);
  const functions = new Appwrite.Functions(client);
  async function call(action, data) {
    if (action === "logout")
      return account.deleteSession({ sessionId: "current" });
    const execution = await functions.createExecution({
      functionId: fn,
      body: JSON.stringify({ action, data }),
      async: false,
    });
    let result;
    try {
      result = JSON.parse(execution.responseBody);
    } catch {
      throw Error("Kiểm tra nhật ký Function " + fn);
    }
    if (result.error) throw Error(result.error);
    return result;
  }
  return { account, call };
})();
