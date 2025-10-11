import { useState } from "react";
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
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);

  // Layout state
  const [videoLayout, setVideoLayout] = useState<VideoLayoutMode>("gallery");
  const [workspaceLayout, setWorkspaceLayout] =
    useState<WorkspaceLayoutMode>("split");

  // Mock participants
  const participants = [
    { name: displayName, isLocal: true, isMuted: isMicMuted, isCameraOff },
    { name: "John Doe", isLocal: false, isMuted: false, isCameraOff: false },
    { name: "Jane Smith", isLocal: false, isMuted: true, isCameraOff: false },
    { name: "Mike Johnson", isLocal: false, isMuted: false, isCameraOff: true },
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
        <div className="h-full flex items-center justify-center text-gray-600 relative bg-white rounded-lg border border-gray-200">
          <div className="text-center">
            <Monitor className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <p className="text-lg font-medium text-gray-900">
              Screen Sharing Active
            </p>
            <p className="text-sm text-gray-600 mt-1">
              You are sharing your screen
            </p>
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
              <div className="text-center text-white">
                <Monitor className="w-16 h-16 mx-auto mb-4 text-green-400" />
                <p className="text-xl mb-2">Screen Share - Full View</p>
                <p className="text-sm text-gray-300">
                  Shared content would appear here
                </p>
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
            onClick={onLeaveRoom}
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
                onClick={() => setIsMicMuted(!isMicMuted)}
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
                onClick={() => setIsCameraOff(!isCameraOff)}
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
                onClick={() => {
                  setIsScreenSharing(!isScreenSharing);
                  if (!isScreenSharing) {
                    setShowWhiteboard(false);
                  }
                }}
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
