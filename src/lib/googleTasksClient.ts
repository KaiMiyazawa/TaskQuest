export type TaskList = {
  id: string;
  title: string;
};

export type TaskItem = {
  id: string;
  title: string;
  status: 'needsAction' | 'completed';
  completed?: string;
  updated?: string;
  due?: string;
  notes?: string;
  parent?: string;
  selfLink?: string;
};

export type TaskWithList = TaskItem & { taskListId: string };

const TASKS_BASE = 'https://tasks.googleapis.com/tasks/v1';

async function getAccessToken(interactive: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(chrome.runtime.lastError || new Error('Failed to acquire token'));
        return;
      }
      resolve(token);
    });
  });
}

async function revokeCachedToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });
}

async function authenticatedFetch(url: string, interactive: boolean): Promise<Response> {
  const token = await getAccessToken(interactive);
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    await revokeCachedToken(token);
    const retryToken = await getAccessToken(true);
    return fetch(url, {
      headers: { Authorization: `Bearer ${retryToken}` },
    });
  }
  return res;
}

export async function getTaskLists(interactive = false): Promise<TaskList[]> {
  const res = await authenticatedFetch(`${TASKS_BASE}/users/@me/lists`, interactive);
  if (!res.ok) {
    throw new Error(`tasklists.list failed: ${res.status}`);
  }
  const data = await res.json();
  return (data.items ?? []).map((item: any) => ({ id: item.id, title: item.title }));
}

async function fetchTasksForList(taskListId: string, interactive: boolean): Promise<TaskWithList[]> {
  let pageToken: string | undefined;
  const tasks: TaskWithList[] = [];
  do {
    const params = new URLSearchParams({
      showCompleted: 'true',
      showHidden: 'false',
      maxResults: '100',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await authenticatedFetch(
      `${TASKS_BASE}/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`,
      interactive,
    );
    if (!res.ok) {
      throw new Error(`tasks.list failed: ${res.status}`);
    }
    const data = await res.json();
    for (const item of data.items ?? []) {
      tasks.push({
        id: item.id,
        title: item.title,
        status: item.status,
        completed: item.completed,
        updated: item.updated,
        due: item.due,
        notes: item.notes,
        parent: item.parent,
        selfLink: item.selfLink,
        taskListId,
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken);
  return tasks;
}

export async function getAllTasks(interactive = false): Promise<TaskWithList[]> {
  const lists = await getTaskLists(interactive);
  const all: TaskWithList[] = [];
  for (const list of lists) {
    const tasks = await fetchTasksForList(list.id, interactive);
    all.push(...tasks);
  }
  return all;
}
