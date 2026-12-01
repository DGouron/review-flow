/**
 * Dashboard module — size-blocked merge requests (SPEC-218): fetches the
 * blocked list feeding the review queue lane and triggers a forced launch.
 */

/**
 * @typedef {Object} SizeBlockApiRow
 * @property {string} mrId
 * @property {number} mrNumber
 * @property {string} title
 * @property {string} url
 * @property {'gitlab' | 'github'} platform
 * @property {string} projectName
 * @property {string} projectPath
 * @property {number} countedLines
 * @property {number} budget
 * @property {string} blockedAt
 */

/**
 * @typedef {Object} SizeBlockApiPayload
 * @property {SizeBlockApiRow[]} blocks
 * @property {boolean} isEmpty
 */

/**
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<SizeBlockApiPayload>}
 */
export async function fetchSizeBlocks(fetchImpl = fetch) {
  const response = await fetchImpl('/api/size-blocks');
  if (!response.ok) {
    throw new Error(`Size blocks request failed: ${response.status}`);
  }
  return response.json();
}

/**
 * @param {{ mrId: string; projectPath: string }} payload
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<{ success: boolean; error?: string }>}
 */
export async function triggerForceLaunch(payload, fetchImpl = fetch) {
  const response = await fetchImpl('/api/mr-tracking/force-start', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  return { success: response.ok && body.success === true, error: body.error };
}
