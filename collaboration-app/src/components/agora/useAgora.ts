import { useState, useRef, useEffect, useCallback } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import type { RemoteUser, AgoraConfig, ScreenSharingState } from "./agoraTypes";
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
  const [screenSharingState, setScreenSharingState] = useState<ScreenSharingState>({
    isActive: false,
    sharerUid: null,
  });

  // Refs for Agora resources
  const clientRef = useRef<any>(null);
  const localVideoTrackRef = useRef<any>(null);
  const localAudioTrackRef = useRef<any>(null);
  const localScreenTrackRef = useRef<any>(null);
  const previousVideoStateRef = useRef<Map<string | number, boolean>>(new Map());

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
            isScreenSharing: false,
          };

          if (mediaType === "video") {
            const hadVideoBefore = previousVideoStateRef.current.get(user.uid) || false;
            const wasScreenSharing = existingUser.isScreenSharing || false;
            const hadVideoButUnpublished = hadVideoBefore && !existingUser.hasVideo;
            
            console.log(`User ${user.uid} published video:`, {
              hadVideoBefore,
              wasScreenSharing,
              hadVideoButUnpublished,
              currentHasVideo: existingUser.hasVideo
            });
            
            existingUser.videoTrack = user.videoTrack;
            existingUser.hasVideo = true;

            // Detect screen share: camera unpublish -> screen publish pattern
            if (hadVideoBefore && !wasScreenSharing && hadVideoButUnpublished) {
              existingUser.isScreenSharing = true;
              console.log(`✓✓✓ User ${user.uid} STARTED SCREEN SHARING`);
              
              setScreenSharingState({
                isActive: true,
                sharerUid: user.uid,
              });
            } else {
              existingUser.isScreenSharing = false;
              console.log(`✓ User ${user.uid} published CAMERA VIDEO`);
            }

            // Always play in the user's video tile
            playVideoTrack(user.videoTrack, `user-${user.uid}`);
            previousVideoStateRef.current.set(user.uid, true);
          }

          if (mediaType === "audio") {
            existingUser.audioTrack = user.audioTrack;
            existingUser.hasAudio = true;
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
            const wasScreenSharing = existingUser.isScreenSharing;
            
            existingUser.videoTrack = undefined;
            existingUser.hasVideo = false;
            
            if (wasScreenSharing) {
              existingUser.isScreenSharing = false;
              previousVideoStateRef.current.delete(user.uid);
              console.log(`User ${user.uid} stopped screen sharing`);
              
              setScreenSharingState({
                isActive: false,
                sharerUid: null,
              });
            } else {
              console.log(`User ${user.uid} unpublished camera`);
            }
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
      const existingUser = newMap.get(user.uid);
      
      if (existingUser?.isScreenSharing) {
        setScreenSharingState({
          isActive: false,
          sharerUid: null,
        });
      }
      
      newMap.delete(user.uid);
      previousVideoStateRef.current.delete(user.uid);
      return newMap;
    });
  }, []);

  // Join stream (enable camera and mic)
  const joinStream = useCallback(async () => {
    try {
      if (!clientRef.current) return;

      const [audioTrack, videoTrack] =
        await AgoraRTC.createMicrophoneAndCameraTracks(
          {},
          {
            encoderConfig: {
              width: { min: 640, ideal: 1920, max: 1920 },
              height: { min: 480, ideal: 1080, max: 1080 },
            },
          }
        );

      localAudioTrackRef.current = audioTrack;
      localVideoTrackRef.current = videoTrack;

      playVideoTrack(videoTrack, `user-${uid}`, 0);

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
        const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        clientRef.current = client;

        client.on("user-published", handleUserPublished);
        client.on("user-unpublished", handleUserUnpublished);
        client.on("user-left", handleUserLeft);

        await client.join(appId, roomId, null, uid);
        setIsConnected(true);

        console.log("Successfully joined channel:", roomId);

        await joinStream();
      } catch (error) {
        console.error("Error initializing Agora:", error);
        setIsConnected(false);
      }
    };

    initAgora();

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
      if (isScreenSharing) {
        setScreenSharingState({
          isActive: false,
          sharerUid: null,
        });
      }

      closeTrack(localVideoTrackRef.current);
      closeTrack(localAudioTrackRef.current);
      closeTrack(localScreenTrackRef.current);

      localVideoTrackRef.current = null;
      localAudioTrackRef.current = null;
      localScreenTrackRef.current = null;

      await clientRef.current?.leave();
      setIsConnected(false);

      console.log("Left channel");
    } catch (error) {
      console.error("Error leaving channel:", error);
    }
  }, [isScreenSharing]);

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
      const screenTrack = await AgoraRTC.createScreenVideoTrack(
        {
          encoderConfig: "1080p_1",
        },
        "auto"
      );

      const videoTrack = Array.isArray(screenTrack) ? screenTrack[0] : screenTrack;
      localScreenTrackRef.current = videoTrack;

      // Unpublish camera if it's on
      if (localVideoTrackRef.current && !isCameraOff) {
        await clientRef.current.unpublish([localVideoTrackRef.current]);
      }

      // Publish screen track
      await clientRef.current.publish([videoTrack]);

      // Play screen share in local user's video tile
      playVideoTrack(videoTrack, `user-${uid}`);

      setIsScreenSharing(true);
      
      setScreenSharingState({
        isActive: true,
        sharerUid: uid,
      });

      console.log("Started screen sharing - displaying in video tile");
    } catch (error) {
      console.error("Error starting screen share:", error);
      setIsScreenSharing(false);
    }
  }, [isScreenSharing, isCameraOff, uid]);

  const stopScreenShare = useCallback(async () => {
    if (!clientRef.current || !isScreenSharing) return;

    try {
      if (localScreenTrackRef.current) {
        localScreenTrackRef.current.stop();
        await clientRef.current.unpublish([localScreenTrackRef.current]);
        localScreenTrackRef.current.close();
        localScreenTrackRef.current = null;
      }

      setIsScreenSharing(false);
      
      setScreenSharingState({
        isActive: false,
        sharerUid: null,
      });

      const videoTrack = localVideoTrackRef.current;
      if (videoTrack && !isCameraOff) {
        await clientRef.current.publish([videoTrack]);
        playVideoTrack(videoTrack, `user-${uid}`);
      }

      console.log("Stopped screen sharing - back to camera");
    } catch (error) {
      console.error("Error stopping screen share:", error);
    }
  }, [isScreenSharing, isCameraOff, uid]);

  return {
    // State
    isMicMuted,
    isCameraOff,
    isScreenSharing,
    remoteUsers,
    isConnected,
    screenSharingState,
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