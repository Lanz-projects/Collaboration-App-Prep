import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { VideoGrid } from "./video-grid";
import {
  ViewOptionsMenu,
  type VideoLayoutMode,
  type WorkspaceLayoutMode,
} from "./view-options-menu";
import { SharedNotesPanel } from "./shared-notes-panel";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  FileText,
  Users,
  PenTool,
  Maximize2,
  Minimize2,
} from "lucide-react";
import AgoraRTC from "agora-rtc-sdk-ng";
import type {
  IAgoraRTCClient,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  IRemoteVideoTrack,
  IRemoteAudioTrack,
} from "agora-rtc-sdk-ng";

// Replace with your actual Agora App ID
const APP_ID = import.meta.env.VITE_AGORA_APP_ID;

interface MainRoomProps {
  roomId: string;
  roomCode: string;
  displayName: string;
  isCreator?: boolean;
  onLeaveRoom: () => void;
}

interface RemoteUser {
  uid: string | number;
  videoTrack?: IRemoteVideoTrack;
  audioTrack?: IRemoteAudioTrack;
  hasVideo: boolean;
  hasAudio: boolean;
}

export function MainRoom({
  roomId,
  roomCode,
  displayName,
  isCreator = false,
  onLeaveRoom,
}: MainRoomProps) {
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState<
    Map<string | number, RemoteUser>
  >(new Map());

  // Layout state
  const [videoLayout, setVideoLayout] = useState<VideoLayoutMode>("gallery");
  const [workspaceLayout, setWorkspaceLayout] =
    useState<WorkspaceLayoutMode>("split");

  // Refs for Agora
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const localAudioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localScreenTrackRef = useRef<any>(null);
  const uid = useRef(getUid()).current;

  // Helper function to get or generate UID
  function getUid() {
    let uid = sessionStorage.getItem("uid");
    if (!uid) {
      uid = String(Math.floor(Math.random() * 10000));
      sessionStorage.setItem("uid", uid);
    }
    return uid;
  }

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
        await client.join(APP_ID, roomId, null, uid);

        console.log("Successfully joined channel:", roomId);

        // Auto-join with video and audio
        await joinStream();
      } catch (error) {
        console.error("Error initializing Agora:", error);
      }
    };

    initAgora();

    // Cleanup on unmount
    return () => {
      leaveChannel();
    };
  }, [roomId, uid]);

  // Re-play videos when layout changes
  useEffect(() => {
    // Re-play local video
    if (localVideoTrackRef.current && !isCameraOff && !isScreenSharing) {
      const localPlayerContainer = document.getElementById(`user-${uid}`);
      if (localPlayerContainer) {
        localVideoTrackRef.current.play(localPlayerContainer);
      }
    }

    // Re-play screen share in workspace
    if (localScreenTrackRef.current && isScreenSharing) {
      const screenContainer =
        workspaceLayout === "focusScreenShare"
          ? document.getElementById("screen-share-container-focus")
          : document.getElementById("screen-share-container");

      if (screenContainer) {
        localScreenTrackRef.current.play(screenContainer);
      }
    }

    // Re-play remote videos
    remoteUsers.forEach((user) => {
      if (user.videoTrack && user.hasVideo) {
        const playerContainer = document.getElementById(`user-${user.uid}`);
        if (playerContainer) {
          user.videoTrack.play(playerContainer);
        }
      }
    });
  }, [
    videoLayout,
    workspaceLayout,
    uid,
    isCameraOff,
    isScreenSharing,
    remoteUsers,
  ]);

  // Leave channel
  const leaveChannel = async () => {
    try {
      // Close local tracks
      localVideoTrackRef.current?.close();
      localAudioTrackRef.current?.close();

      // Close screen track if active
      if (localScreenTrackRef.current) {
        localScreenTrackRef.current.close();
        localScreenTrackRef.current = null;
      }

      // Leave the channel
      await clientRef.current?.leave();

      console.log("Left channel");
    } catch (error) {
      console.error("Error leaving channel:", error);
    }
  };

  // Join stream (enable camera and mic)
  const joinStream = async () => {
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
      const localPlayerContainer = document.getElementById(`user-${uid}`);
      if (localPlayerContainer && videoTrack) {
        videoTrack.play(localPlayerContainer);
      }

      // Publish tracks
      await clientRef.current.publish([audioTrack, videoTrack]);
      console.log("Published local tracks");
    } catch (error) {
      console.error("Error joining stream:", error);
    }
  };

  // Handle remote user published
  const handleUserPublished = async (
    user: any,
    mediaType: "audio" | "video"
  ) => {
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
          setTimeout(() => {
            const playerContainer = document.getElementById(`user-${user.uid}`);
            if (playerContainer && user.videoTrack) {
              user.videoTrack.play(playerContainer);
            }
          }, 100);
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
  };

  // Handle remote user unpublished
  const handleUserUnpublished = (user: any, mediaType: "audio" | "video") => {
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
  };

  // Handle user left
  const handleUserLeft = (user: any) => {
    console.log("User left:", user.uid);
    setRemoteUsers((prev) => {
      const newMap = new Map(prev);
      newMap.delete(user.uid);
      return newMap;
    });
  };

  // Toggle microphone
  const toggleMic = async () => {
    if (localAudioTrackRef.current) {
      await localAudioTrackRef.current.setEnabled(isMicMuted);
      setIsMicMuted(!isMicMuted);
    }
  };

  // Toggle camera
  const toggleCamera = async () => {
    if (localVideoTrackRef.current) {
      await localVideoTrackRef.current.setEnabled(isCameraOff);
      setIsCameraOff(!isCameraOff);
    }
  };

  // Toggle screen sharing
  const toggleScreenShare = async () => {
    if (!clientRef.current) return;

    try {
      if (!isScreenSharing) {
        // Start screen sharing
        const screenTrack = await AgoraRTC.createScreenVideoTrack(
          {
            encoderConfig: "1080p_1",
          },
          "auto"
        );

        // Handle both single track and array of tracks
        const videoTrack = Array.isArray(screenTrack)
          ? screenTrack[0]
          : screenTrack;
        localScreenTrackRef.current = videoTrack;

        // Unpublish camera if it's on
        if (localVideoTrackRef.current && !isCameraOff) {
          await clientRef.current.unpublish([localVideoTrackRef.current]);
        }

        // Publish screen track
        await clientRef.current.publish([videoTrack]);

        setIsScreenSharing(true);
        setShowWhiteboard(false);

        // Play screen track in workspace container after state update
        setTimeout(() => {
          const screenShareContainer = document.getElementById(
            "screen-share-container"
          );
          if (screenShareContainer) {
            videoTrack.play(screenShareContainer);
            console.log("Playing screen share in workspace");
          }
        }, 100);

        console.log("Started screen sharing");
      } else {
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
          setTimeout(() => {
            const localPlayerContainer = document.getElementById(`user-${uid}`);
            if (localPlayerContainer) {
              videoTrack.play(localPlayerContainer);
            }
          }, 100);
        }

        console.log("Stopped screen sharing");
      }
    } catch (error) {
      console.error("Error toggling screen share:", error);
      setIsScreenSharing(false);
    }
  };

  // Handle leave room
  const handleLeaveRoom = async () => {
    await leaveChannel();
    onLeaveRoom();
  };

  // Build participants list for VideoGrid
  const participants = [
    {
      name: displayName,
      isLocal: true,
      isMuted: isMicMuted,
      isCameraOff,
      uid: uid,
    },
    {
      name: "Test User",
      isLocal: false,
      isMuted: false,
      isCameraOff: false,
      uid: 9999, // unique ID
    },
    ...Array.from(remoteUsers.values()).map((user) => ({
      name: `User ${user.uid}`,
      isLocal: false,
      isMuted: !user.hasAudio,
      isCameraOff: !user.hasVideo,
      uid: user.uid,
    })),
  ];

  const handleWorkspaceLayoutChange = (layout: WorkspaceLayoutMode) => {
    setWorkspaceLayout(layout);

    // Auto-adjust other states based on layout
    if (layout === "focusScreenShare" && !isScreenSharing) {
      setIsScreenSharing(true);
      setShowWhiteboard(false);
    }
  };

  const getWorkspaceContent = () => {
    if (isScreenSharing) {
      return (
        <div className="h-full flex items-center justify-center text-gray-600 relative bg-black rounded-lg border border-gray-200">
          {/* Screen share video container */}
          <div
            id="screen-share-container"
            className="w-full h-full flex items-center justify-center"
          >
            {/* Fallback message if video doesn't load */}
            <div className="text-center text-white">
              <Monitor className="w-16 h-16 mx-auto mb-4 text-green-500" />
              <p className="text-lg font-medium">Screen Sharing Active</p>
              <p className="text-sm text-gray-300 mt-1">
                Your screen is being shared
              </p>
            </div>
          </div>
          {workspaceLayout === "split" && (
            <Button
              variant="outline"
              size="sm"
              className="absolute top-4 right-4 border-gray-300 hover:bg-gray-50"
              onClick={() => setWorkspaceLayout("focusScreenShare")}
            >
              <Maximize2 className="w-4 h-4 mr-2" />
              Focus
            </Button>
          )}
        </div>
      );
    }

    if (showWhiteboard) {
      return (
        <div className="h-full flex items-center justify-center text-gray-600 relative bg-white rounded-lg border border-gray-200">
          <div className="text-center">
            <PenTool className="w-16 h-16 mx-auto mb-4 text-blue-500" />
            <p className="text-lg font-medium text-gray-900">
              Whiteboard Active
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Collaborative drawing space
            </p>
          </div>
          {workspaceLayout === "split" && (
            <Button
              variant="outline"
              size="sm"
              className="absolute top-4 right-4 border-gray-300 hover:bg-gray-50"
              onClick={() => setWorkspaceLayout("focusWorkspace")}
            >
              <Maximize2 className="w-4 h-4 mr-2" />
              Focus
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className="h-full flex items-center justify-center text-gray-600 bg-white rounded-lg border border-gray-200">
        <div className="text-center">
          <div className="flex gap-6 justify-center mb-6">
            <Monitor className="w-16 h-16 text-gray-400" />
            <PenTool className="w-16 h-16 text-gray-400" />
          </div>
          <p className="text-lg font-medium text-gray-900">Workspace Area</p>
          <p className="text-sm text-gray-600 mt-1">
            Share your screen or use the whiteboard
          </p>
        </div>
      </div>
    );
  };

  const renderMainContent = () => {
    switch (workspaceLayout) {
      case "fullVideo":
        return (
          <div className="flex-1 p-6">
            <VideoGrid
              participants={participants}
              videoLayout={videoLayout}
              workspaceLayout={workspaceLayout}
              className="h-full bg-white rounded-lg shadow-sm border border-gray-200"
            />
          </div>
        );

      case "focusWorkspace":
        return (
          <div className="flex-1 flex flex-col">
            {/* Exit Focus button - no video thumbnails */}
            <div className="p-2 border-b border-border bg-muted/30">
              <div className="flex items-center justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWorkspaceLayout("split")}
                >
                  <Minimize2 className="w-4 h-4 mr-2" />
                  Exit Focus
                </Button>
              </div>
            </div>
            {/* Maximized workspace */}
            <div className="flex-1 p-4">
              <div className="h-full border border-border rounded-lg bg-card">
                {getWorkspaceContent()}
              </div>
            </div>
          </div>
        );

      case "focusScreenShare":
        return (
          <div className="flex-1 flex flex-col">
            {/* Exit Focus button - no video thumbnails */}
            <div className="p-2 border-b border-border bg-muted/30">
              <div className="flex items-center justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWorkspaceLayout("split")}
                >
                  <Minimize2 className="w-4 h-4 mr-2" />
                  Exit Focus
                </Button>
              </div>
            </div>
            {/* Full screen share */}
            <div className="flex-1 bg-black flex items-center justify-center">
              <div
                id="screen-share-container-focus"
                className="w-full h-full flex items-center justify-center"
              >
                <div className="text-center text-white">
                  <Monitor className="w-16 h-16 mx-auto mb-4 text-green-400" />
                  <p className="text-xl mb-2">Screen Share - Full View</p>
                  <p className="text-sm text-gray-300">
                    Your shared screen appears here
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      default: // 'split'
        return (
          <div className="flex-1 flex flex-col">
            {/* Video Grid */}
            <div className="p-6 border-b border-gray-200 bg-white">
              <VideoGrid
                participants={participants}
                videoLayout={videoLayout}
                workspaceLayout={workspaceLayout}
                className="bg-gray-50 rounded-lg p-4"
              />
            </div>
            {/* Workspace Area */}
            <div className="flex-1 p-6">{getWorkspaceContent()}</div>
          </div>
        );
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="flex items-center justify-between p-6 border-b border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Room: {roomId}
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Code: {roomCode} {isCreator && "• Created by you"}
            </p>
          </div>
          <Badge
            variant="outline"
            className="flex items-center gap-2 px-3 py-1 bg-blue-50 border-blue-200 text-blue-700"
          >
            <Users className="w-4 h-4" />
            {participants.length} participants
          </Badge>
        </div>
        <div className="flex items-center gap-4">
          <ViewOptionsMenu
            videoLayout={videoLayout}
            workspaceLayout={workspaceLayout}
            onVideoLayoutChange={setVideoLayout}
            onWorkspaceLayoutChange={handleWorkspaceLayoutChange}
            isScreenSharing={isScreenSharing}
          />
          <Button
            variant="destructive"
            onClick={handleLeaveRoom}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
          >
            Leave Room
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex">
        {renderMainContent()}

        {/* Right Side - Shared Notes Panel */}
        <SharedNotesPanel
          isVisible={showNotes}
          onClose={() => setShowNotes(false)}
          currentUser={displayName}
          participants={participants}
        />
      </div>

      {/* Control Bar - Hide in full focus modes */}
      {workspaceLayout !== "focusWorkspace" &&
        workspaceLayout !== "focusScreenShare" && (
          <div className="p-6 border-t border-gray-200 bg-white shadow-lg">
            <div className="flex items-center justify-center gap-6">
              <Button
                variant={isMicMuted ? "destructive" : "secondary"}
                size="lg"
                onClick={toggleMic}
                className={`flex items-center gap-3 px-6 py-3 rounded-lg font-medium transition-colors ${
                  isMicMuted
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300"
                }`}
              >
                {isMicMuted ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
                {isMicMuted ? "Unmute" : "Mute"} Mic
              </Button>

              <Button
                variant={isCameraOff ? "destructive" : "secondary"}
                size="lg"
                onClick={toggleCamera}
                className={`flex items-center gap-3 px-6 py-3 rounded-lg font-medium transition-colors ${
                  isCameraOff
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300"
                }`}
              >
                {isCameraOff ? (
                  <VideoOff className="w-5 h-5" />
                ) : (
                  <Video className="w-5 h-5" />
                )}
                {isCameraOff ? "Turn On" : "Turn Off"} Camera
              </Button>

              <Button
                variant={isScreenSharing ? "default" : "secondary"}
                size="lg"
                onClick={toggleScreenShare}
                className={`flex items-center gap-3 px-6 py-3 rounded-lg font-medium transition-colors ${
                  isScreenSharing
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300"
                }`}
              >
                <Monitor className="w-5 h-5" />
                {isScreenSharing ? "Stop" : "Share"} Screen
              </Button>

              <Button
                variant={showWhiteboard ? "default" : "secondary"}
                size="lg"
                onClick={() => {
                  setShowWhiteboard(!showWhiteboard);
                  if (!showWhiteboard) {
                    setIsScreenSharing(false);
                  }
                }}
                className={`flex items-center gap-3 px-6 py-3 rounded-lg font-medium transition-colors ${
                  showWhiteboard
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300"
                }`}
              >
                <PenTool className="w-5 h-5" />
                {showWhiteboard ? "Close" : "Whiteboard"}
              </Button>

              <Button
                variant={showNotes ? "default" : "secondary"}
                size="lg"
                onClick={() => setShowNotes(!showNotes)}
                className={`flex items-center gap-3 px-6 py-3 rounded-lg font-medium transition-colors ${
                  showNotes
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300"
                }`}
              >
                <FileText className="w-5 h-5" />
                Notes
              </Button>
            </div>
          </div>
        )}
    </div>
  );
}
