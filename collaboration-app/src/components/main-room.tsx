import { useState, useEffect } from "react";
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
  Minimize2,
} from "lucide-react";
import { useAgoraRTC } from "./agora/useAgora";
import { getUid } from "./agora/agoraHelpers";

const APP_ID = import.meta.env.VITE_AGORA_APP_ID;

interface MainRoomProps {
  roomId: string;
  roomCode: string;
  displayName: string;
  isCreator?: boolean;
  onLeaveRoom: () => void;
}

export function MainRoom({
  roomId,
  roomCode,
  displayName,
  isCreator = false,
  onLeaveRoom,
}: MainRoomProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [videoLayout, setVideoLayout] = useState<VideoLayoutMode>("gallery");
  const [workspaceLayout, setWorkspaceLayout] = useState<WorkspaceLayoutMode>("split");
  const [expandedUserId, setExpandedUserId] = useState<string | number | null>(null);
  const [notesPanelWidth, setNotesPanelWidth] = useState(400); // Track notes panel width

  const uid = getUid();

  const {
    isMicMuted,
    isCameraOff,
    isScreenSharing,
    remoteUsers,
    localVideoTrack,
    localScreenTrack,
    leaveChannel,
    toggleMicrophone,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    getUserDisplayName,
    noteContent,
    noteLock,
    acquireNoteLock,
    releaseNoteLock,
    sendNoteUpdate,
  } = useAgoraRTC({
    appId: APP_ID,
    roomId,
    uid,
    displayName,
  });

  // Re-play videos when layout changes
  useEffect(() => {
    // Small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      // Re-play local video/screen in tile
      const localTrack = isScreenSharing ? localScreenTrack : localVideoTrack;
      if (localTrack && (!isCameraOff || isScreenSharing)) {
        const localPlayerContainer = document.getElementById(`user-${uid}`);
        if (localPlayerContainer) {
          localTrack.play(localPlayerContainer);
        }
      }

      // If local user is expanded in workspace, play there too
      if (expandedUserId === uid && localTrack) {
        const workspaceContainer = document.getElementById("workspace-video-container");
        if (workspaceContainer) {
          // Clear container first
          workspaceContainer.innerHTML = '';
          localTrack.play(workspaceContainer, { fit: "contain" });
          
          // Force the video element to maintain aspect ratio
          setTimeout(() => {
            const videoElement = workspaceContainer.querySelector('video');
            if (videoElement) {
              videoElement.style.objectFit = 'contain';
              videoElement.style.width = '100%';
              videoElement.style.height = '100%';
            }
          }, 50);
          console.log("Playing local track in workspace");
        }
      }

      // Re-play remote videos in tiles
      remoteUsers.forEach((user) => {
        if (user.videoTrack && user.hasVideo) {
          const playerContainer = document.getElementById(`user-${user.uid}`);
          if (playerContainer) {
            user.videoTrack.play(playerContainer);
          }

          // If this remote user is expanded in workspace
          if (expandedUserId === user.uid) {
            const workspaceContainer = document.getElementById("workspace-video-container");
            if (workspaceContainer) {
              // Clear container first
              workspaceContainer.innerHTML = '';
              user.videoTrack.play(workspaceContainer, { fit: "contain" });
              
              // Force the video element to maintain aspect ratio
              setTimeout(() => {
                const videoElement = workspaceContainer.querySelector('video');
                if (videoElement) {
                  videoElement.style.objectFit = 'contain';
                  videoElement.style.width = '100%';
                  videoElement.style.height = '100%';
                }
              }, 50);
              console.log(`Playing user ${user.uid}'s track in workspace`);
            }
          }
        }
      });
    }, 100);

    return () => clearTimeout(timer);
  }, [
    videoLayout,
    workspaceLayout,
    uid,
    isCameraOff,
    isScreenSharing,
    remoteUsers,
    localVideoTrack,
    localScreenTrack,
    expandedUserId,
  ]);

  const handleLeaveRoom = async () => {
    await leaveChannel();
    onLeaveRoom();
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      await stopScreenShare();
      // If workspace was showing our screen share, clear it
      if (expandedUserId === uid) {
        setExpandedUserId(null);
        setWorkspaceLayout("split");
      }
    } else {
      await startScreenShare();
      setShowWhiteboard(false);
      // Auto-expand our own screen share to workspace
      setExpandedUserId(uid);
      setWorkspaceLayout("focusWorkspace");
    }
  };

  // Handle clicking on a video tile to expand it
  const handleVideoTileClick = (userId: string | number) => {
    setExpandedUserId(userId);
    setWorkspaceLayout("focusWorkspace");
    setShowWhiteboard(false);
  };

  // Build participants list for VideoGrid
  const participants = [
    {
      name: displayName,
      isLocal: true,
      isMuted: isMicMuted,
      isCameraOff,
      uid: uid,
      isScreenSharing,
    },
    ...Array.from(remoteUsers.values()).map((user) => ({
      name: getUserDisplayName(user.uid),
      isLocal: false,
      isMuted: !user.hasAudio,
      isCameraOff: !user.hasVideo,
      uid: user.uid,
      isScreenSharing: user.isScreenSharing || false,
    })),
  ];

  const handleWorkspaceLayoutChange = (layout: WorkspaceLayoutMode) => {
    setWorkspaceLayout(layout);

    if (layout !== "focusWorkspace") {
      setExpandedUserId(null);
    }

    if (layout === "focusScreenShare" && !isScreenSharing) {
      handleToggleScreenShare();
      setShowWhiteboard(false);
    }
  };

  const roomName = roomId.split("#")[0];

  const getWorkspaceContent = () => {
    // If a user is expanded, show their video feed
    if (expandedUserId !== null) {
      const isLocalUser = expandedUserId === uid;
      const remoteUser = remoteUsers.get(expandedUserId);
      const userIsScreenSharing = isLocalUser ? isScreenSharing : remoteUser?.isScreenSharing;
      const displayNameForUser = isLocalUser ? displayName : getUserDisplayName(expandedUserId);

      return (
        <div className="h-full relative bg-black rounded-lg border border-gray-200 overflow-hidden flex items-center justify-center">
          {/* Video container - Agora renders here with proper aspect ratio */}
          <div
            id="workspace-video-container"
            className="w-full h-full bg-black"
            style={{ 
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          />
          
          {/* Info badge overlay */}
          <div className="absolute bottom-4 left-4 bg-black/70 text-white px-3 py-2 rounded text-sm font-medium z-10">
            {displayNameForUser}'s {userIsScreenSharing ? "Screen Share" : "Camera"}
          </div>

          {/* Collapse button */}
          <Button
            variant="outline"
            size="sm"
            className="absolute top-4 right-4 border-gray-300 bg-black/50 text-white hover:bg-black/70 z-10"
            onClick={() => {
              setExpandedUserId(null);
              setWorkspaceLayout("split");
            }}
          >
            <Minimize2 className="w-4 h-4 mr-2" />
            Collapse
          </Button>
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
            Click on a video tile to expand, or use the whiteboard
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
              onTileClick={handleVideoTileClick}
              className="h-full bg-white rounded-lg shadow-sm border border-gray-200"
            />
          </div>
        );

      case "focusWorkspace":
        return (
          <div className="flex-1 flex flex-col">
            <div className="p-2 border-b border-border bg-muted/30">
              <div className="flex items-center justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setWorkspaceLayout("split");
                    setExpandedUserId(null);
                  }}
                >
                  <Minimize2 className="w-4 h-4 mr-2" />
                  Exit Focus
                </Button>
              </div>
            </div>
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
            <div className="flex-1 bg-black flex items-center justify-center">
              <div className="text-center text-white">
                <Monitor className="w-16 h-16 mx-auto mb-4 text-green-400" />
                <p className="text-xl mb-2">Screen Share Mode</p>
                <p className="text-sm text-gray-300">
                  Click on a screen sharing tile to view it here
                </p>
              </div>
            </div>
          </div>
        );

      default: // 'split'
        return (
          <div className="flex-1 flex flex-col">
            <div className="p-6 border-b border-gray-200 bg-white">
              <VideoGrid
                participants={participants}
                videoLayout={videoLayout}
                workspaceLayout={workspaceLayout}
                onTileClick={handleVideoTileClick}
                className="bg-gray-50 rounded-lg p-4"
              />
            </div>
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
              Room: {roomName}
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
      <div className="flex-1 flex relative overflow-hidden">
        {/* Main content - always full width */}
        <div className="flex-1">
          {renderMainContent()}
        </div>

        {/* Notes Panel - Overlay with resizable width */}
        {showNotes && (
          <div 
            className="absolute right-0 top-0 bottom-0 flex shadow-2xl z-50"
            style={{ width: `${notesPanelWidth}px` }}
          >
            {/* Resize handle on the left side */}
            <div
              className="w-2 bg-gray-200 hover:bg-blue-500 transition-colors cursor-col-resize relative group flex items-center justify-center flex-shrink-0"
              onMouseDown={(e) => {
                e.preventDefault();
                const startX = e.clientX;
                const startWidth = notesPanelWidth;

                const handleMouseMove = (e: MouseEvent) => {
                  const diff = startX - e.clientX;
                  const newWidth = Math.min(Math.max(startWidth + diff, 280), 800);
                  setNotesPanelWidth(newWidth);
                };

                const handleMouseUp = () => {
                  document.removeEventListener('mousemove', handleMouseMove);
                  document.removeEventListener('mouseup', handleMouseUp);
                };

                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', handleMouseUp);
              }}
            >
              {/* Visual grip indicator */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="flex flex-col gap-1">
                  <div className="w-1 h-8 bg-gray-400 group-hover:bg-white rounded-full" />
                </div>
              </div>
            </div>

            {/* Notes panel */}
            <div className="flex-1 h-full overflow-hidden">
              <SharedNotesPanel
                isVisible={showNotes}
                onClose={() => setShowNotes(false)}
                currentUser={displayName}
                currentUserId={uid.toString()}
                participants={participants}
                noteContent={noteContent}
                lockedBy={noteLock.userId}
                lockedByName={noteLock.displayName}
                onAcquireLock={acquireNoteLock}
                onReleaseLock={releaseNoteLock}
                onSendNoteUpdate={sendNoteUpdate}
              />
            </div>
          </div>
        )}
      </div>

      {/* Control Bar */}
      {workspaceLayout !== "focusWorkspace" &&
        workspaceLayout !== "focusScreenShare" && (
          <div className="p-6 border-t border-gray-200 bg-white shadow-lg">
            <div className="flex items-center justify-center gap-6">
              <Button
                variant={isMicMuted ? "destructive" : "secondary"}
                size="lg"
                onClick={toggleMicrophone}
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
                onClick={handleToggleScreenShare}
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
                    stopScreenShare();
                    setExpandedUserId(null);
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