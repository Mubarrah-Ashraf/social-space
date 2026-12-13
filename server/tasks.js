/**
 * Collaborative Ranking Tasks & Reference Scoring Rubrics for SocialSpace.
 *
 * Two matched-difficulty main scenarios (Island Survival & Mountain Emergency)
 * plus a short Practice scenario for the 3-minute tutorial.
 *
 * Scoring Rubric (0-100 scale, identical structure across both main tasks):
 * - Selection Score (max 60 pts): Sum of expert utility weights for the 5 chosen items.
 *   Expert top-5 items have weights [16, 14, 12, 10, 8] (sum = 60).
 *   Remaining 5 items have partial weights [4, 3, 2, 1, 0].
 * - Ordering Score (max 40 pts): For each item placed in positions 1..5 that belongs
 *   in the expert top 5, award max(0, 8 - 2 * |groupRank - expertRank|).
 *   Exact match of all 5 ranks = 5 * 8 = 40 pts.
 * Total possible score = 100 pts.
 */

const TASKS = {
  practice: {
    id: 'practice',
    title: 'Practice: Campus Study Session',
    durationSeconds: 180,
    maxRank: 5,
    scenario:
      'Practice task: Your group is organizing a 3-hour exam study session on campus. Discuss and rank the 5 most useful items from the list below.',
    items: [
      { id: 'notes', name: 'Lecture Notes', description: 'Printed summary of course slides', expertRank: 1, weight: 16 },
      { id: 'laptop', name: 'Laptop & Charger', description: 'Shared computer with past papers', expertRank: 2, weight: 14 },
      { id: 'whiteboard', name: 'Whiteboard Markers', description: 'For working through problems together', expertRank: 3, weight: 12 },
      { id: 'water', name: 'Water Bottles', description: 'Keeps everyone hydrated', expertRank: 4, weight: 10 },
      { id: 'timer', name: 'Study Timer', description: 'Helps pace breaks and topics', expertRank: 5, weight: 8 },
      { id: 'snacks', name: 'Snacks', description: 'Light biscuits and fruit', expertRank: 6, weight: 4 },
      { id: 'highlighters', name: 'Highlighters', description: 'Assorted colored pens', expertRank: 7, weight: 3 },
      { id: 'headphones', name: 'Headphones', description: 'Noise-canceling headphones', expertRank: 8, weight: 2 },
      { id: 'sticky', name: 'Sticky Notes', description: 'Small reminder pads', expertRank: 9, weight: 1 },
      { id: 'speaker', name: 'Bluetooth Speaker', description: 'Portable music speaker', expertRank: 10, weight: 0 }
    ]
  },

  island: {
    id: 'island',
    title: 'Task 1: Island Survival Challenge',
    durationSeconds: 420,
    maxRank: 5,
    scenario:
      'Your small boat has run aground on a remote, uninhabited tropical island. Rescue is expected within 3–4 days. As a group, select and rank the 5 MOST useful items (1 = most important) within 7 minutes.',
    items: [
      { id: 'water_bottle', name: 'Water Filter Bottle', description: 'Purifies fresh stream or rainwater for drinking', expertRank: 1, weight: 16 },
      { id: 'first_aid', name: 'First-Aid Kit', description: 'Bandages, antiseptic, and basic emergency medicine', expertRank: 2, weight: 14 },
      { id: 'mirror', name: 'Signal Mirror', description: 'Reflects sunlight to signal passing boats or aircraft', expertRank: 3, weight: 12 },
      { id: 'tarp', name: 'Waterproof Blanket / Tarp', description: 'Provides shade, rain shelter, and rainwater collection', expertRank: 4, weight: 10 },
      { id: 'rope', name: '20m Nylon Rope', description: 'Useful for securing shelter, gear, and climbing', expertRank: 5, weight: 8 },
      { id: 'flashlight', name: 'LED Flashlight', description: 'Visibility at night and nighttime signaling', expertRank: 6, weight: 4 },
      { id: 'knife', name: 'Pocket Multi-Tool', description: 'Cutting cordage, preparing food, minor repairs', expertRank: 7, weight: 3 },
      { id: 'map', name: 'Regional Sea Map', description: 'Shows surrounding islands and shipping lanes', expertRank: 8, weight: 2 },
      { id: 'compass', name: 'Magnetic Compass', description: 'Determines cardinal directions on the island', expertRank: 9, weight: 1 },
      { id: 'book', name: 'Wildlife Field Guide', description: 'Illustrated guide to coastal birds and plants', expertRank: 10, weight: 0 }
    ]
  },

  mountain: {
    id: 'mountain',
    title: 'Task 2: Mountain Emergency Challenge',
    durationSeconds: 420,
    maxRank: 5,
    scenario:
      'A sudden storm has stranded your hiking group on a cold mountain ridge at dusk. Mountain rescue will reach your trailhead by tomorrow afternoon. Select and rank the 5 MOST useful items (1 = most important) within 7 minutes.',
    items: [
      { id: 'thermal_blanket', name: 'Thermal Emergency Blanket', description: 'Retains body heat and prevents hypothermia', expertRank: 1, weight: 16 },
      { id: 'water_thermos', name: 'Insulated Water Flask (2L)', description: 'Prevents dehydration at high altitude', expertRank: 2, weight: 14 },
      { id: 'whistle_flare', name: 'Emergency Whistle & Flare', description: 'Alerts search-and-rescue teams in low visibility', expertRank: 3, weight: 12 },
      { id: 'first_aid_mtn', name: 'Mountain First-Aid Kit', description: 'Treats sprains, cuts, and cold injuries', expertRank: 4, weight: 10 },
      { id: 'headlamp', name: 'Waterproof Headlamp', description: 'Hands-free lighting in darkness and fog', expertRank: 5, weight: 8 },
      { id: 'energy_bars', name: 'High-Calorie Energy Bars', description: 'Quick energy to maintain body warmth', expertRank: 6, weight: 4 },
      { id: 'rope_mtn', name: 'Climbing Cord (15m)', description: 'Secures shelter tarp or stabilizes steep steps', expertRank: 7, weight: 3 },
      { id: 'topo_map', name: 'Topographic Trail Map', description: 'Shows elevation contours and nearby shelters', expertRank: 8, weight: 2 },
      { id: 'goggles', name: 'Windproof Goggles', description: 'Protects eyes from blowing snow and grit', expertRank: 9, weight: 1 },
      { id: 'camera', name: 'Action Camera', description: 'Records video with a small LCD screen', expertRank: 10, weight: 0 }
    ]
  }
};

/**
 * Returns a sanitized copy of a task for clients (without revealing expertRank/weight).
 */
function getPublicTask(taskId) {
  const task = TASKS[taskId] || TASKS.island;
  return {
    id: task.id,
    title: task.title,
    durationSeconds: task.durationSeconds,
    maxRank: task.maxRank,
    scenario: task.scenario,
    items: task.items.map(({ id, name, description }) => ({ id, name, description }))
  };
}

/**
 * Scores a submitted ranking array of item IDs against the reference rubric.
 */
function scoreRanking(taskId, rankedIds) {
  const task = TASKS[taskId];
  if (!task || !Array.isArray(rankedIds)) {
    return { totalScore: 0, selectionScore: 0, orderingScore: 0, maxScore: 100 };
  }

  const uniqueIds = [...new Set(rankedIds)].slice(0, task.maxRank);
  const itemMap = new Map(task.items.map((item) => [item.id, item]));

  let selectionScore = 0;
  let orderingScore = 0;

  uniqueIds.forEach((itemId, idx) => {
    const item = itemMap.get(itemId);
    if (!item) return;

    selectionScore += item.weight;

    const groupRank = idx + 1;
    if (item.expertRank <= task.maxRank) {
      const rankDiff = Math.abs(groupRank - item.expertRank);
      orderingScore += Math.max(0, 8 - 2 * rankDiff);
    }
  });

  const totalScore = selectionScore + orderingScore;
  return {
    totalScore,
    selectionScore,
    orderingScore,
    maxScore: 100,
    submittedCount: uniqueIds.length
  };
}

module.exports = {
  TASKS,
  getPublicTask,
  scoreRanking
};
