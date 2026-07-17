import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import {SpeechClient} from "@google-cloud/speech";

admin.initializeApp();
const db = admin.firestore();
const speechClient = new SpeechClient();

/**
 * Triggered when a new user is created in Firebase Auth.
 * Creates a user profile document in Firestore.
 */
export const onUserCreated = functions.auth.user().onCreate(async (user) => {
  await db.collection("users").doc(user.uid).set({
    displayName: user.displayName || "",
    email: user.email || "",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    lifetimePrayers: 0,
    lifetimeSessions: 0,
  }, {merge: true});

  functions.logger.info(`User profile created for ${user.uid}`);
});

/**
 * Triggered when a prayer session is written.
 * Updates the user's lifetime statistics.
 */
export const onSessionCompleted = functions.firestore
  .document("prayer_sessions/{sessionId}")
  .onWrite(async (change, context) => {
    const data = change.after.data();
    if (!data) return;

    // Only process completed sessions (endTime is set)
    if (!data.endTime) return;

    const userId = data.userId as string;

    // Recalculate lifetime stats
    const sessionsSnapshot = await db.collection("prayer_sessions")
      .where("userId", "==", userId)
      .where("endTime", "!=", null)
      .get();

    let totalPrayers = 0;
    let totalSessions = 0;

    sessionsSnapshot.forEach((doc) => {
      const session = doc.data();
      totalPrayers += (session.prayerCount as number) || 0;
      totalSessions += 1;
    });

    await db.collection("users").doc(userId).set({
      lifetimePrayers: totalPrayers,
      lifetimeSessions: totalSessions,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    }, {merge: true});

    functions.logger.info(
      `Updated lifetime stats for ${userId}: ` +
      `${totalPrayers} prayers, ${totalSessions} sessions`
    );
  });

/**
 * HTTPS endpoint: receives base64 audio in POST body, returns Malayalam
 * transcript via Google Cloud Speech-to-Text API.
 */
export const transcribeAudio = functions
  .runWith({
    timeoutSeconds: 120,
    memory: "512MB",
  })
  .https.onRequest(async (req, res) => {
    // CORS
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    // Auth
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({error: "Missing Bearer token"});
      return;
    }
    let uid: string;
    try {
      const token = authHeader.split("Bearer ")[1];
      const decoded = await admin.auth().verifyIdToken(token);
      uid = decoded.uid;
    } catch (e) {
      res.status(401).json({error: "Invalid token"});
      return;
    }

    const {audioBase64} = req.body;
    if (!audioBase64) {
      res.status(400).json({error: "audioBase64 is required"});
      return;
    }

    const startTime = Date.now();
    const audioBytes = Buffer.from(audioBase64, "base64");

    functions.logger.info(
      `Transcription request from ${uid}: ${audioBytes.length} bytes`
    );

    try {
      const [response] = await speechClient.recognize({
        audio: {content: audioBase64},
        config: {
          encoding: "WEBM_OPUS" as const,
          sampleRateHertz: 48000,
          languageCode: "ml-IN",
          model: "latest_long",
          enableAutomaticPunctuation: true,
          useEnhanced: true,
          audioChannelCount: 1,
        },
      });

      const transcript = response.results
        ?.map((r) => r.alternatives?.[0]?.transcript || "")
        .join(" ")
        .trim() || "";

      const confidence =
        response.results?.[0]?.alternatives?.[0]?.confidence || 0;

      const processingTime = Date.now() - startTime;

      functions.logger.info(
        `Result for ${uid}: "${transcript.substring(0, 200)}" ` +
        `(confidence: ${confidence.toFixed(3)}, ${processingTime}ms, ` +
        `segments: ${response.results?.length || 0})`
      );

      res.json({transcript, confidence, processingTime});
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      functions.logger.error(`Speech-to-Text error for ${uid}: ${errMsg}`);
      res.status(500).json({error: errMsg});
    }
  });

/**
 * Scheduled function to clean up stale active sessions.
 * Runs daily and marks sessions older than 24h as inactive.
 */
export const cleanupStaleSessions = functions.pubsub
  .schedule("every 24 hours")
  .onRun(async () => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;

    const staleSnapshot = await db.collection("prayer_sessions")
      .where("isActive", "==", true)
      .where("startTime", "<", cutoff)
      .get();

    const batch = db.batch();
    staleSnapshot.forEach((doc) => {
      batch.update(doc.ref, {
        isActive: false,
        endTime: cutoff,
        durationSeconds: Math.floor((cutoff - (doc.data().startTime as number)) / 1000),
      });
    });

    if (!staleSnapshot.empty) {
      await batch.commit();
      functions.logger.info(
        `Cleaned up ${staleSnapshot.size} stale sessions`
      );
    }
  });

/**
 * HTTP function to get aggregated stats for a user.
 */
export const getUserStatsApi = functions.https.onRequest(async (req, res) => {
  // Verify auth token
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({error: "Unauthorized"});
    return;
  }

  try {
    const token = authHeader.split("Bearer ")[1];
    const decoded = await admin.auth().verifyIdToken(token);
    const userId = decoded.uid;

    const userDoc = await db.collection("users").doc(userId).get();
    const userData = userDoc.data();

    const today = new Date().toISOString().split("T")[0];
    const todayStatsDoc = await db.collection("daily_stats")
      .doc(`${userId}_${today}`)
      .get();

    res.json({
      lifetimePrayers: userData?.lifetimePrayers || 0,
      lifetimeSessions: userData?.lifetimeSessions || 0,
      todayPrayers: todayStatsDoc.data()?.totalPrayers || 0,
    });
  } catch (error) {
    functions.logger.error("getUserStats error:", error);
    res.status(500).json({error: "Internal server error"});
  }
});
