const deviceGrid = document.getElementById("device-grid");
const serverStatus = document.getElementById("server-status");
const lastRefresh = document.getElementById("last-refresh");
const deviceTemplate = document.getElementById("device-template");
const resetButton = document.getElementById("reset-button");
const pendingAliases = new Map();
const aliasSaveTimers = new Map();
const deviceMessageStates = new Map();

function formatTime(value) {
    if (!value) {
        return "-";
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString("ko-KR");
}

async function copyMessage(text, button) {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.top = "-9999px";
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            document.execCommand("copy");
            document.body.removeChild(textarea);
        }

        const originalText = button.textContent;
        button.textContent = "Copied";
        setTimeout(() => {
            button.textContent = originalText;
        }, 1000);
    } catch (error) {
        serverStatus.textContent = `Error: ${error.message}`;
    }
}

function getActiveAliasState() {
    const activeElement = document.activeElement;
    if (!activeElement || !activeElement.classList.contains("alias-input")) {
        return null;
    }

    return {
        uuid: activeElement.dataset.uuid,
        selectionStart: activeElement.selectionStart ?? 0,
        selectionEnd: activeElement.selectionEnd ?? 0,
    };
}

function getMessagesState() {
    const states = new Map();
    document.querySelectorAll(".messages").forEach((element) => {
        const uuid = element.dataset.uuid;
        if (!uuid) {
            return;
        }

        const maxScrollTop = Math.max(element.scrollHeight - element.clientHeight, 0);
        const distanceFromBottom = maxScrollTop - element.scrollTop;
        states.set(uuid, {
            scrollTop: element.scrollTop,
            isNearBottom: distanceFromBottom < 24,
            scrollHeight: element.scrollHeight,
        });
    });
    return states;
}

function renderDevices(items) {
    const activeAliasState = getActiveAliasState();
    const previousMessageStates = getMessagesState();
    deviceGrid.innerHTML = "";

    if (!Array.isArray(items) || !items.length) {
        const empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = "아직 들어온 클립보드가 없습니다.";
        deviceGrid.appendChild(empty);
        return;
    }

    for (const rawDevice of items) {
        const device = {
            uuid: rawDevice?.uuid ?? "unknown",
            alias: rawDevice?.alias ?? "",
            trigger: rawDevice?.trigger ?? "unknown",
            messages: Array.isArray(rawDevice?.messages) ? rawDevice.messages : [],
        };
        const pendingAlias = pendingAliases.get(device.uuid);
        const aliasValue = pendingAlias ?? device.alias ?? "";
        const alias = aliasValue.trim() || device.uuid;
        const latestMessage = device.messages[device.messages.length - 1];
        const latestMessageKey = latestMessage
            ? `${latestMessage.received_at}::${latestMessage.clipboard}`
            : "";
        const previousDeviceState = deviceMessageStates.get(device.uuid);
        const hasNewMessage = previousDeviceState
            ? previousDeviceState.latestMessageKey !== latestMessageKey
            : true;
        const node = deviceTemplate.content.firstElementChild.cloneNode(true);
        node.querySelector(".device-alias").textContent = alias;
        node.querySelector(".device-id").textContent = device.uuid;
        node.querySelector(".device-trigger").textContent = device.trigger || "unknown";
        const aliasInput = node.querySelector(".alias-input");
        aliasInput.dataset.uuid = device.uuid;
        aliasInput.value = aliasValue;
        aliasInput.addEventListener("input", (event) => {
            const nextAlias = event.target.value;
            pendingAliases.set(device.uuid, nextAlias);
            node.querySelector(".device-alias").textContent = nextAlias.trim() || device.uuid;
            scheduleAliasSave(device.uuid, nextAlias);
        });
        aliasInput.addEventListener("blur", async (event) => {
            const nextAlias = event.target.value;
            await flushAliasSave(device.uuid, nextAlias);
        });

        const messages = node.querySelector(".messages");
        messages.dataset.uuid = device.uuid;
        for (const rawMessage of device.messages) {
            const message = {
                received_at: rawMessage?.received_at ?? "",
                clipboard: rawMessage?.clipboard ?? "",
            };
            const item = document.createElement("section");
            item.className = "message";
            item.innerHTML = `
                <div class="message-top">
                    <p class="message-time">${formatTime(message.received_at)}</p>
                    <button class="copy-button" type="button">Copy</button>
                </div>
                <p class="message-text"></p>
            `;
            item.querySelector(".message-text").textContent = message.clipboard;
            item.querySelector(".copy-button").addEventListener("click", async (event) => {
                await copyMessage(message.clipboard, event.currentTarget);
            });
            messages.appendChild(item);
        }

        deviceGrid.appendChild(node);
        const previousState = previousMessageStates.get(device.uuid);

        requestAnimationFrame(() => {
            if (hasNewMessage && (previousState?.isNearBottom ?? true)) {
                messages.scrollTop = messages.scrollHeight;
            } else if (previousState) {
                messages.scrollTop = previousState.scrollTop;
            }
        });

        deviceMessageStates.set(device.uuid, {
            latestMessageKey,
        });

        if (activeAliasState?.uuid === device.uuid) {
            aliasInput.focus();
            aliasInput.setSelectionRange(
                activeAliasState.selectionStart,
                activeAliasState.selectionEnd,
            );
        }
    }
}

function scheduleAliasSave(uuid, alias) {
    const currentTimer = aliasSaveTimers.get(uuid);
    if (currentTimer) {
        clearTimeout(currentTimer);
    }

    const timer = setTimeout(async () => {
        await flushAliasSave(uuid, alias);
    }, 600);

    aliasSaveTimers.set(uuid, timer);
}

async function flushAliasSave(uuid, alias) {
    const currentTimer = aliasSaveTimers.get(uuid);
    if (currentTimer) {
        clearTimeout(currentTimer);
        aliasSaveTimers.delete(uuid);
    }

    try {
        await saveAlias(uuid, alias);
        pendingAliases.delete(uuid);
    } catch (error) {
        serverStatus.textContent = `Error: ${error.message}`;
    }
}

async function saveAlias(uuid, alias) {
    const response = await fetch("/api/device-alias", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ uuid, alias }),
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
}

async function refreshDevices() {
    try {
        const response = await fetch("/api/devices", { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        renderDevices(data.items || []);
        serverStatus.textContent = "Online";
        lastRefresh.textContent = new Date().toLocaleTimeString("ko-KR");
    } catch (error) {
        serverStatus.textContent = `Error: ${error.message}`;
    }
}

async function resetDevices() {
    const confirmed = window.confirm("현재 수신된 클립보드 목록을 모두 지울까요?");
    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch("/api/reset", {
            method: "POST",
            cache: "no-store",
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        await refreshDevices();
    } catch (error) {
        serverStatus.textContent = `Error: ${error.message}`;
    }
}

refreshDevices();
setInterval(refreshDevices, 2000);
resetButton.addEventListener("click", resetDevices);
