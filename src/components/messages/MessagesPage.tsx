"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { css } from "styled-system/css";
import { Drawer, Spinner, toast } from "@/components/ds";
import { useAuth } from "@/components/context/AuthContext";
import RequestCustomOrderDialog from "@/components/customOrders/RequestCustomOrderDialog";
import DirectOfferDialog from "@/components/customOrders/DirectOfferDialog";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { useConversations } from "@/hooks/useConversations";
import { useChat } from "@/hooks/useChat";
import type { Conversation } from "@/types/message";
import ConversationList from "./ConversationList";
import ChatView from "./ChatView";
import DetailsPanel from "./DetailsPanel";

export type MessagesRole = "client" | "freelancer";

// The page fills exactly the screen under the sticky top bar (48px) and never scrolls itself;
// only the list, the chat and the details column scroll inside. The footer is hidden here (FooterGate).
const pageCss = css({ h: "calc(100dvh - 48px)", display: "flex", overflow: "hidden", bg: "surface" });
// Phones show one pane at a time (the list, or the open chat with a back button);
// `data-pane` on the page says which. From `md` up the list sits beside the chat.
const listPaneCss = css({
  display: { base: "none", md: "flex" },
  "[data-pane=list] > &": { display: "flex" },
  w: { base: "100%", md: "300px", lg: "340px" },
  flexShrink: 0,
  minW: 0,
  borderRightWidth: { base: 0, md: "1px" },
  borderRightStyle: "solid",
  borderRightColor: "hairline",
});
const chatPaneCss = css({
  display: { base: "none", md: "flex" },
  "[data-pane=chat] > &": { display: "flex" },
  flex: 1,
  minW: 0,
});
// The details column sits beside the chat on wide screens; narrower ones open it in a drawer.
const detailsPaneCss = css({
  display: { base: "none", xl: "flex" },
  flexDirection: "column",
  w: "320px",
  flexShrink: 0,
  minH: 0,
  overflowY: "auto",
  borderLeftWidth: "1px",
  borderLeftStyle: "solid",
  borderLeftColor: "hairline",
  bg: "surface",
});
const fallbackCss = css({ display: "flex", justifyContent: "center", alignItems: "center", minH: "100vh", color: "accent" });

const WIDE_QUERY = "(min-width: 1280px)"; // Panda's `xl`
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => true);

function MessagesContent({ role }: { role: MessagesRole }) {
  const searchParams = useSearchParams();
  const conversationIdParam = searchParams.get("id");
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const wide = useWide();

  const { conversations, loading: conversationsLoading } = useConversations();
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  // A link to one conversation (from an order or a notification) opens straight on the chat.
  const [pane, setPane] = useState<"list" | "chat">(conversationIdParam ? "chat" : "list");
  const [panelShown, setPanelShown] = useState(true); // wide screens
  const [drawerOpen, setDrawerOpen] = useState(false); // narrower screens
  const [requestServiceId, setRequestServiceId] = useState<number | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);

  const selectedId = selectedConversation?.id ?? null;

  // Everything under ["conversations"]: the list (tags, previews), this chat's
  // details and cards, and its order steps.
  const refreshAll = () => queryClient.invalidateQueries({ queryKey: qk.conversations() });

  const { messages, loading: messagesLoading, sending, sendMessage, markAsRead } = useChat(selectedId, refreshAll);

  const { data: context } = useQuery({
    queryKey: qk.conversationContext(selectedId ?? 0),
    queryFn: () => api.getConversationContext(selectedId!),
    enabled: selectedId !== null,
    // Realtime refreshes it on every change; polling covers a dropped socket.
    refetchInterval: 15_000,
  });
  const { data: eventsRes } = useQuery({
    queryKey: qk.conversationEvents(selectedId ?? 0),
    queryFn: () => api.getConversationOrderEvents(selectedId!),
    enabled: selectedId !== null,
    refetchInterval: 30_000,
  });
  // Ignore what's left over from the previous chat until this one's data arrives.
  const chatContext = selectedId !== null ? context : undefined;
  const orderEvents = eventsRes?.data ?? [];

  // Select the conversation from the URL param, fetching it directly if it isn't
  // in the loaded list, so deep links from orders/notifications always open the
  // right thread; otherwise fall back to the first one. The synchronous half runs
  // during render (React's "adjust state when the inputs change" pattern).
  const conversationId = conversationIdParam ? Number(conversationIdParam) : null;
  const listedConversation = conversationId !== null ? conversations.find((c) => c.id === conversationId) : undefined;
  const syncKey = `${conversationIdParam ?? ""}|${conversations.length}`;
  if (syncKey !== syncedKey) {
    setSyncedKey(syncKey);
    if (conversationId !== null) {
      if (listedConversation && selectedConversation?.id !== conversationId) {
        setSelectedConversation(listedConversation);
      }
    } else if (conversations.length > 0 && !selectedConversation) {
      setSelectedConversation(conversations[0]);
    }
  }

  // Deep link to a conversation that isn't in the loaded list.
  useEffect(() => {
    if (conversationId === null || listedConversation || selectedConversation?.id === conversationId) return;
    api.get(`/api/conversations/${conversationId}`)
      .then((res) => { if (res?.data) setSelectedConversation(res.data as Conversation); })
      .catch(() => {});
  }, [conversationId, listedConversation, selectedConversation]);

  // Mark messages as read when a conversation is opened.
  useEffect(() => {
    if (selectedConversation && selectedConversation.unread_count > 0) markAsRead();
  }, [selectedConversation, markAsRead]);

  const handleSelectConversation = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setPane("chat");
    setDrawerOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("id", String(conversation.id));
    window.history.replaceState({}, "", url.toString());
  };

  const handleSendMessage = async (body: string, file?: File) => {
    const sent = await sendMessage(body, file);
    if (!sent) toast.error(file ? "The file could not be sent. Please try again." : "The message could not be sent. Please try again.");
  };

  const detailsOpen = wide ? panelShown : drawerOpen;
  const toggleDetails = () => (wide ? setPanelShown((v) => !v) : setDrawerOpen((v) => !v));

  // The details column's "start" button: a request on the person's service (clients;
  // with several services the + menu lists each one), or a direct offer (freelancers).
  const requestServices = chatContext?.viewer.can_request ? chatContext.other.request_services : [];
  const startDeal = requestServices.length > 0
    ? { label: "Request a custom order", run: () => setRequestServiceId(requestServices[0].id) }
    : chatContext?.viewer.can_offer
      ? { label: "Send a custom offer", run: () => setOfferOpen(true) }
      : null;
  const requestService = requestServices.find((s) => s.id === requestServiceId) ?? null;
  const otherName = chatContext?.other.name ?? selectedConversation?.other_participant?.name ?? "";

  const details = (
    <DetailsPanel
      context={chatContext}
      viewerUserId={user?.id}
      onStartDeal={startDeal ? () => { setDrawerOpen(false); startDeal.run(); } : undefined}
      startLabel={startDeal?.label ?? null}
    />
  );

  return (
    <div className={pageCss} data-pane={pane}>
      <div className={listPaneCss}>
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={handleSelectConversation}
          loading={conversationsLoading}
          viewerUserId={user?.id}
          backHref={`/dashboard/${role}`}
        />
      </div>
      <div className={chatPaneCss}>
        <ChatView
          conversation={selectedConversation}
          messages={messages}
          loading={messagesLoading}
          sending={sending}
          onSendMessage={handleSendMessage}
          viewerRole={role}
          context={chatContext}
          orderEvents={orderEvents}
          onRefresh={refreshAll}
          detailsOpen={detailsOpen}
          onToggleDetails={toggleDetails}
          onRequest={setRequestServiceId}
          onOffer={() => setOfferOpen(true)}
          onBack={() => setPane("list")}
        />
      </div>
      {selectedConversation && wide && panelShown && <aside className={detailsPaneCss} aria-label="Chat details">{details}</aside>}

      {selectedConversation && !wide && (
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} side="right" size="sm" title="Details" flush>
          {details}
        </Drawer>
      )}

      {requestService && (
        <RequestCustomOrderDialog
          open
          onClose={() => { setRequestServiceId(null); refreshAll(); }}
          serviceId={requestService.id}
          freelancerName={otherName}
          minBudget={requestService.custom_min_budget}
          instructions={requestService.custom_instructions}
          inChat
        />
      )}
      {chatContext?.viewer.can_offer && (
        <DirectOfferDialog
          open={offerOpen}
          onClose={() => { setOfferOpen(false); refreshAll(); }}
          clientUserId={chatContext.other.id}
          clientName={otherName}
        />
      )}
    </div>
  );
}

/** The Messages page of a space. Both spaces render this; only the role differs. */
export default function MessagesPage({ role }: { role: MessagesRole }) {
  return (
    <Suspense fallback={<div className={fallbackCss}><Spinner size={40} /></div>}>
      <MessagesContent role={role} />
    </Suspense>
  );
}
