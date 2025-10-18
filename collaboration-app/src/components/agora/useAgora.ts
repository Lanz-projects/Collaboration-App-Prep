import { useState, useRef, useEffect, useCallback } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import type { RemoteUser, AgoraConfig, AgoraState, AgoraActions } from "./agoraTypes";
import { playVideoTrack, closeTrack } from "./agoraHelpers";

export function useAgoraRTC(config: AgoraConfig) {
  const { appId, roomId, uid } = config;

  // State
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState<Map<string | number, RemoteUser>>(
    new Map()
  );
  const [isConnected, setIsConnected] = useState(false);

  // Refs for Agora resources
  const clientRef = useRef<any>(null);
  const localVideoTrackRef = useRef<any>(null);
  const localAudioTrackRef = useRef<any>(null);
  const localScreenTrackRef = useRef<any>(null);

  // Event Handlers
  const handleUserPublished = useCallback(
    async (user: any, mediaType: "audio" | "video") => {
      try {
        await clientRef.current?.subscribe(user, mediaType);
        console.log("Subscribed to user:", user.uid, mediaType);

        setRemoteUsers((prev) => {
          const newMap = new Map(prev);
          const existingUser: RemoteUser = newMap.get(user.uid) || {
            uid: user.uid,
            hasVideo: false,
            hasAudio: false,
            videoTrack: undefined,
            audioTrack: undefined,
          };

          if (mediaType === "video") {
            existingUser.videoTrack = user.videoTrack;
            existingUser.hasVideo = true;

            // Play the video track
            playVideoTrack(user.videoTrack, `user-${user.uid}`);
          }

          if (mediaType === "audio") {
            existingUser.audioTrack = user.audioTrack;
            existingUser.hasAudio = true;
            // Play the audio track
            user.audioTrack?.play();
          }

          newMap.set(user.uid, existingUser);
          return newMap;
        });
      } catch (error) {
        console.error("Error subscribing to user:", error);
      }
    },
    []
  );

  const handleUserUnpublished = useCallback(
    (user: any, mediaType: "audio" | "video") => {
      console.log("User unpublished:", user.uid, mediaType);

      setRemoteUsers((prev) => {
        const newMap = new Map(prev);
        const existingUser = newMap.get(user.uid);

        if (existingUser) {
          if (mediaType === "video") {
            existingUser.videoTrack = undefined;
            existingUser.hasVideo = false;
          }
          if (mediaType === "audio") {
            existingUser.audioTrack = undefined;
            existingUser.hasAudio = false;
          }
          newMap.set(user.uid, existingUser);
        }

        return newMap;
      });
    },
    []
  );

  const handleUserLeft = useCallback((user: any) => {
    console.log("User left:", user.uid);
    setRemoteUsers((prev) => {
      const newMap = new Map(prev);
      newMap.delete(user.uid);
      return newMap;
    });
  }, []);

  // Join stream (enable camera and mic)
  const joinStream = useCallback(async () => {
    try {
      if (!clientRef.current) return;

      // Create local tracks
      const [audioTrack, videoTrack] =
        await AgoraRTC.createMicrophoneAndCameraTracks(
          {}, // audio config
          {
            encoderConfig: {
              width: { min: 640, ideal: 1920, max: 1920 },
              height: { min: 480, ideal: 1080, max: 1080 },
            },
          }
        );

      localAudioTrackRef.current = audioTrack;
      localVideoTrackRef.current = videoTrack;

      // Play local video
      playVideoTrack(videoTrack, `user-${uid}`, 0);

      // Publish tracks
      await clientRef.current.publish([audioTrack, videoTrack]);
      console.log("Published local tracks");
    } catch (error) {
      console.error("Error joining stream:", error);
    }
  }, [uid]);

  // Initialize Agora client
  useEffect(() => {
    const initAgora = async () => {
      try {
        // Create Agora client
        const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        clientRef.current = client;

        // Set up event listeners
        client.on("user-published", handleUserPublished);
        client.on("user-unpublished", handleUserUnpublished);
        client.on("user-left", handleUserLeft);

        // Join the channel (token can be null for testing)
        await client.join(appId, roomId, null, uid);
        setIsConnected(true);

        console.log("Successfully joined channel:", roomId);

        // Auto-join with video and audio
        await joinStream();
      } catch (error) {
        console.error("Error initializing Agora:", error);
        setIsConnected(false);
      }
    };

    initAgora();

    // Cleanup on unmount
    return () => {
      leaveChannel();
    };
  }, [appId, roomId, uid, handleUserPublished, handleUserUnpublished, handleUserLeft, joinStream]);

  // Actions
  const joinChannel = useCallback(async () => {
    await joinStream();
  }, [joinStream]);

  const leaveChannel = useCallback(async () => {
    try {
      // Close local tracks
      closeTrack(localVideoTrackRef.current);
      closeTrack(localAudioTrackRef.current);
      closeTrack(localScreenTrackRef.current);

      localVideoTrackRef.current = null;
      localAudioTrackRef.current = null;
      localScreenTrackRef.current = null;

      // Leave the channel
      await clientRef.current?.leave();
      setIsConnected(false);

      console.log("Left channel");
    } catch (error) {
      console.error("Error leaving channel:", error);
    }
  }, []);

  const toggleMicrophone = useCallback(async () => {
    if (localAudioTrackRef.current) {
      await localAudioTrackRef.current.setEnabled(isMicMuted);
      setIsMicMuted(!isMicMuted);
    }
  }, [isMicMuted]);

  const toggleCamera = useCallback(async () => {
    if (localVideoTrackRef.current) {
      await localVideoTrackRef.current.setEnabled(isCameraOff);
      setIsCameraOff(!isCameraOff);
    }
  }, [isCameraOff]);

  const startScreenShare = useCallback(async () => {
    if (!clientRef.current || isScreenSharing) return;

    try {
      // Start screen sharing
      const screenTrack = await AgoraRTC.createScreenVideoTrack(
        {
          encoderConfig: "1080p_1",
        },
        "auto"
      );

      // Handle both single track and array of tracks
      const videoTrack = Array.isArray(screenTrack) ? screenTrack[0] : screenTrack;
      localScreenTrackRef.current = videoTrack;

      // Unpublish camera if it's on
      if (localVideoTrackRef.current && !isCameraOff) {
        await clientRef.current.unpublish([localVideoTrackRef.current]);
      }

      // Publish screen track
      await clientRef.current.publish([videoTrack]);

      setIsScreenSharing(true);

      console.log("Started screen sharing");
    } catch (error) {
      console.error("Error starting screen share:", error);
      setIsScreenSharing(false);
    }
  }, [isScreenSharing, isCameraOff]);

  const stopScreenShare = useCallback(async () => {
    if (!clientRef.current || !isScreenSharing) return;

    try {
      // Stop screen sharing
      if (localScreenTrackRef.current) {
        localScreenTrackRef.current.stop();
        await clientRef.current.unpublish([localScreenTrackRef.current]);
        localScreenTrackRef.current.close();
        localScreenTrackRef.current = null;
      }

      setIsScreenSharing(false);

      const videoTrack = localVideoTrackRef.current;
      if (videoTrack && !isCameraOff) {
        await clientRef.current.publish([videoTrack]);

        // Play camera track back
        playVideoTrack(videoTrack, `user-${uid}`);
      }

      console.log("Stopped screen sharing");
    } catch (error) {
      console.error("Error stopping screen share:", error);
    }
  }, [isScreenSharing, isCameraOff, uid]);

  // Return state and actions
  return {
    // State
    isMicMuted,
    isCameraOff,
    isScreenSharing,
    remoteUsers,
    isConnected,
    localVideoTrack: localVideoTrackRef.current,
    localScreenTrack: localScreenTrackRef.current,
    uid,

    // Actions
    joinChannel,
    leaveChannel,
    toggleMicrophone,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
  };
}