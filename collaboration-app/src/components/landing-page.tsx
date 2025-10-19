import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

interface LandingPageProps {
  onJoinRoom: (
    roomId: string,
    roomCode: string,
    displayName: string,
    password?: string
  ) => void;
  onCreateRoom: (
    roomId: string,
    roomCode: string,
    displayName: string,
    password?: string
  ) => void;
}

export function LandingPage({ onJoinRoom, onCreateRoom }: LandingPageProps) {
  // Join Room state
  const [joinRoomId, setJoinRoomId] = useState("");
  const [joinRoomCode, setJoinRoomCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [joinDisplayName, setJoinDisplayName] = useState("");

  // Create Room state
  const [createRoomId, setCreateRoomId] = useState("");
  const [generatedRoomCode, setGeneratedRoomCode] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createDisplayName, setCreateDisplayName] = useState("");

  // Initialize: Generate random 4-digit code and load saved display name
  useEffect(() => {
    // Generate initial room code
    setGeneratedRoomCode(Math.floor(1000 + Math.random() * 9000).toString());
    
    // Load saved display name from sessionStorage if it exists
    const savedDisplayName = sessionStorage.getItem('display_name');
    if (savedDisplayName) {
      setJoinDisplayName(savedDisplayName);
      setCreateDisplayName(savedDisplayName);
    }
  }, []);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate that all required fields are filled
    if (joinRoomId.trim() && joinRoomCode.trim() && joinDisplayName.trim()) {
      // Validate that room code is exactly 4 digits
      if (joinRoomCode.length !== 4) {
        alert("Room code must be exactly 4 digits");
        return;
      }
      
      onJoinRoom(
        joinRoomId.trim(),
        joinRoomCode.trim(),
        joinDisplayName.trim(),
        joinPassword.trim() || undefined
      );
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate that all required fields are filled
    if (createRoomId.trim() && createDisplayName.trim()) {
      onCreateRoom(
        createRoomId.trim(),
        generatedRoomCode,
        createDisplayName.trim(),
        createPassword.trim() || undefined
      );
    }
  };

  const regenerateCode = () => {
    setGeneratedRoomCode(Math.floor(1000 + Math.random() * 9000).toString());
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <Card className="shadow-lg border-0 bg-white">
          <CardHeader className="text-center pb-8">
            <CardTitle className="text-3xl font-semibold text-gray-900 mb-2">
              Video Collaboration
            </CardTitle>
            <p className="text-gray-600 text-base">
              Connect and collaborate with your team
            </p>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <Tabs defaultValue="join" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-8 bg-gray-100 p-1 rounded-lg">
                <TabsTrigger value="join" className="rounded-md">
                  Join a Room
                </TabsTrigger>
                <TabsTrigger value="create" className="rounded-md">
                  Create a Room
                </TabsTrigger>
              </TabsList>

              <TabsContent value="join" className="mt-2">
                <form onSubmit={handleJoinSubmit} className="space-y-6">
                  <div className="flex gap-4">
                    <div className="flex-1 space-y-3">
                      <Label
                        htmlFor="joinRoomId"
                        className="text-sm font-medium text-gray-700"
                      >
                        Room ID
                      </Label>
                      <Input
                        id="joinRoomId"
                        type="text"
                        placeholder="Enter room name"
                        value={joinRoomId}
                        onChange={(e) => setJoinRoomId(e.target.value)}
                        required
                        className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="w-28 space-y-3">
                      <Label
                        htmlFor="joinRoomCode"
                        className="text-sm font-medium text-gray-700"
                      >
                        Room Code
                      </Label>
                      <Input
                        id="joinRoomCode"
                        type="text"
                        placeholder="0000"
                        maxLength={4}
                        value={joinRoomCode}
                        onChange={(e) =>
                          setJoinRoomCode(
                            e.target.value.replace(/\D/g, "").slice(0, 4)
                          )
                        }
                        required
                        className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500 text-center font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Label
                      htmlFor="joinPassword"
                      className="text-sm font-medium text-gray-700"
                    >
                      Password{" "}
                      <span className="text-gray-500 font-normal">
                        (Optional)
                      </span>
                    </Label>
                    <Input
                      id="joinPassword"
                      type="password"
                      placeholder="Optional password"
                      value={joinPassword}
                      onChange={(e) => setJoinPassword(e.target.value)}
                      className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label
                      htmlFor="joinDisplayName"
                      className="text-sm font-medium text-gray-700"
                    >
                      Display Name
                    </Label>
                    <Input
                      id="joinDisplayName"
                      type="text"
                      placeholder="Your name"
                      value={joinDisplayName}
                      onChange={(e) => setJoinDisplayName(e.target.value)}
                      required
                      className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors"
                    size="lg"
                  >
                    Join Room
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="create" className="mt-2">
                <form onSubmit={handleCreateSubmit} className="space-y-6">
                  <div className="flex gap-4">
                    <div className="flex-1 space-y-3">
                      <Label
                        htmlFor="createRoomId"
                        className="text-sm font-medium text-gray-700"
                      >
                        Room ID
                      </Label>
                      <Input
                        id="createRoomId"
                        type="text"
                        placeholder="Name your room"
                        value={createRoomId}
                        onChange={(e) => setCreateRoomId(e.target.value)}
                        required
                        className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="w-36 space-y-3">
                      <Label className="text-sm font-medium text-gray-700">
                        Generated Room Code
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          type="text"
                          value={generatedRoomCode}
                          readOnly
                          className="h-11 bg-gray-50 text-gray-600 cursor-not-allowed border-gray-200 text-center font-mono font-semibold"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={regenerateCode}
                          className="h-11 px-3 border-gray-300 hover:bg-gray-50"
                        >
                          ↻
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Label
                      htmlFor="createPassword"
                      className="text-sm font-medium text-gray-700"
                    >
                      Password{" "}
                      <span className="text-gray-500 font-normal">
                        (Optional)
                      </span>
                    </Label>
                    <Input
                      id="createPassword"
                      type="password"
                      placeholder="Set optional password"
                      value={createPassword}
                      onChange={(e) => setCreatePassword(e.target.value)}
                      className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label
                      htmlFor="createDisplayName"
                      className="text-sm font-medium text-gray-700"
                    >
                      Display Name
                    </Label>
                    <Input
                      id="createDisplayName"
                      type="text"
                      placeholder="Your name"
                      value={createDisplayName}
                      onChange={(e) => setCreateDisplayName(e.target.value)}
                      required
                      className="h-11 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors"
                    size="lg"
                  >
                    Create Room
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}