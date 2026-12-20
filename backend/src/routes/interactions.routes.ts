import { Router } from 'express';
import { authenticateSession } from '../middleware/auth.middleware';
import { toggleLike, getLikedSongs } from '../services/interactions.service';

import {
  parseListeningBatch,
  parseListeningCursor,
  readListeningEvents,
  saveListeningEvents,
} from '../services/listening.service';

const router = Router();

router.post('/listening', authenticateSession, async (req: any, res) => {
  const events = parseListeningBatch(req.body?.events);
  if (!events) return res.status(400).json({ error: 'Invalid listening events' });
  try {
    const accepted = await saveListeningEvents(req.user.id, events);
    return res.json({ accepted });
  } catch (error) {
    console.error('Listening upload failed', error instanceof Error ? error.name : 'UnknownError');
    return res.status(500).json({ error: 'Could not save listening history' });
  }
});

router.get('/listening', authenticateSession, async (req: any, res) => {
  const cursor = parseListeningCursor(req.query.after);
  if (cursor === undefined) return res.status(400).json({ error: 'Invalid listening cursor' });
  try {
    return res.json(await readListeningEvents(req.user.id, cursor));
  } catch (error) {
    console.error('Listening download failed', error instanceof Error ? error.name : 'UnknownError');
    return res.status(500).json({ error: 'Could not load listening history' });
  }
});

// Toggle a like for a song
router.post('/songs/:id/like', authenticateSession, async (req: any, res) => {
  try {
    const isLiked = await toggleLike(req.user.id, req.params.id);
    res.json({ liked: isLiked });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all liked songs
router.get('/songs/liked', authenticateSession, async (req: any, res) => {
  try {
    const tracks = await getLikedSongs(req.user.id);
    res.json(tracks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
