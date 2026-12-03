-- Utilitários de interface: criação de elementos, estilo e janela modal navegável (mouse, toque e controle).
local Players = game:GetService("Players")
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")

local Ui = {}
Ui.C = {
	bg = Color3.fromRGB(34, 29, 25),
	edge = Color3.fromRGB(58, 50, 43),
	ink = Color3.fromRGB(246, 239, 228),
	mute = Color3.fromRGB(191, 179, 165),
	yel = Color3.fromRGB(255, 210, 63),
	red = Color3.fromRGB(255, 59, 47),
	dark = Color3.fromRGB(21, 18, 15),
	green = Color3.fromRGB(93, 255, 122),
	blue = Color3.fromRGB(79, 216, 255),
}
Ui.LANE = {
	Color3.fromRGB(63, 220, 90),
	Color3.fromRGB(255, 59, 47),
	Color3.fromRGB(255, 210, 63),
	Color3.fromRGB(63, 140, 255),
	Color3.fromRGB(255, 138, 31),
}

function Ui.new(class, props, children)
	local o = Instance.new(class)
	local parent = nil
	for k, v in pairs(props or {}) do
		if k == "Parent" then
			parent = v
		else
			o[k] = v
		end
	end
	for _, c in ipairs(children or {}) do
		c.Parent = o
	end
	if parent then
		o.Parent = parent
	end
	return o
end
local new = Ui.new

function Ui.corner(o, r)
	new("UICorner", { CornerRadius = UDim.new(0, r or 8), Parent = o })
	return o
end
function Ui.stroke(o, c, t)
	new("UIStroke", { Color = c or Ui.C.edge, Thickness = t or 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border, Parent = o })
	return o
end
function Ui.pad(o, px)
	new("UIPadding", { PaddingTop = UDim.new(0, px), PaddingBottom = UDim.new(0, px), PaddingLeft = UDim.new(0, px), PaddingRight = UDim.new(0, px), Parent = o })
	return o
end

function Ui.gui(name, order)
	local pg = Players.LocalPlayer:WaitForChild("PlayerGui")
	local old = pg:FindFirstChild(name)
	if old then
		old:Destroy()
	end
	return new("ScreenGui", { Name = name, ResetOnSpawn = false, DisplayOrder = order or 1, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, IgnoreGuiInset = false, Parent = pg })
end

function Ui.label(text, size, props)
	local l = new("TextLabel", { BackgroundTransparency = 1, Text = text, TextSize = size or 16, Font = Enum.Font.GothamMedium, TextColor3 = Ui.C.ink, TextWrapped = true })
	for k, v in pairs(props or {}) do
		l[k] = v
	end
	return l
end

function Ui.button(text, cb, props)
	local b = new("TextButton", {
		Text = text,
		TextSize = 16,
		Font = Enum.Font.GothamBold,
		TextColor3 = Ui.C.ink,
		BackgroundColor3 = Ui.C.bg,
		AutoButtonColor = true,
		Size = UDim2.new(1, 0, 0, 44),
		Selectable = true,
	})
	for k, v in pairs(props or {}) do
		b[k] = v
	end
	Ui.corner(b, 8)
	Ui.stroke(b)
	if cb then
		b.Activated:Connect(cb)
	end
	return b
end

-- ===== janela modal =====
local modalGui, current = nil, nil
function Ui.closeModal()
	if current then
		current:Destroy()
		current = nil
	end
	if GuiService.SelectedObject and not GuiService.SelectedObject:IsDescendantOf(game) then
		GuiService.SelectedObject = nil
	end
end
function Ui.modalOpen()
	return current ~= nil
end

-- opts = { title, text, input = {placeholder, text, max}, buttons = { {text, cb, disabled, keep, hot} }, close = "Fechar" }
function Ui.modal(opts)
	if not modalGui then
		modalGui = Ui.gui("Modal", 20)
	end
	Ui.closeModal()
	local frame = new("Frame", {
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		Size = UDim2.new(0.92, 0, 0.86, 0),
		BackgroundColor3 = Ui.C.bg,
		Parent = modalGui,
	})
	new("UISizeConstraint", { MaxSize = Vector2.new(480, 620), Parent = frame })
	Ui.corner(frame, 12)
	Ui.stroke(frame, Ui.C.edge, 3)
	Ui.pad(frame, 16)
	new("UIListLayout", { Padding = UDim.new(0, 8), SortOrder = Enum.SortOrder.LayoutOrder, Parent = frame })
	local order = 0
	local function nextOrder()
		order = order + 1
		return order
	end
	Ui.label(opts.title or "", 30, { Font = Enum.Font.Bangers, TextColor3 = Ui.C.yel, Size = UDim2.new(1, 0, 0, 34), TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = nextOrder(), Parent = frame })
	if opts.text and opts.text ~= "" then
		Ui.label(opts.text, 15, { Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = Ui.C.mute, RichText = true, LayoutOrder = nextOrder(), Parent = frame })
	end
	local box = nil
	if opts.input then
		box = new("TextBox", {
			PlaceholderText = opts.input.placeholder or "",
			Text = opts.input.text or "",
			ClearTextOnFocus = false,
			TextSize = 18,
			Font = Enum.Font.GothamBold,
			TextColor3 = Ui.C.ink,
			PlaceholderColor3 = Ui.C.mute,
			BackgroundColor3 = Ui.C.dark,
			Size = UDim2.new(1, 0, 0, 44),
			LayoutOrder = nextOrder(),
			Parent = frame,
		})
		Ui.corner(box, 8)
		Ui.stroke(box)
	end
	local list = new("ScrollingFrame", {
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Size = UDim2.new(1, 0, 1, -(order * 46 + 60)),
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
		ScrollBarThickness = 6,
		LayoutOrder = nextOrder(),
		Parent = frame,
	})
	new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder, Parent = list })
	new("UIPadding", { PaddingRight = UDim.new(0, 8), PaddingTop = UDim.new(0, 2), PaddingLeft = UDim.new(0, 2), Parent = list })
	local first = nil
	for i, bd in ipairs(opts.buttons or {}) do
		local b = Ui.button(bd.text, function()
			if bd.disabled then
				return
			end
			local value = box and box.Text or nil
			if not bd.keep then
				Ui.closeModal()
			end
			if bd.cb then
				bd.cb(value)
			end
		end, { LayoutOrder = i, TextXAlignment = Enum.TextXAlignment.Left })
		Ui.pad(b, 10)
		b.Size = UDim2.new(1, -4, 0, 44)
		if bd.disabled then
			b.TextColor3 = Ui.C.mute
			b.BackgroundTransparency = 0.4
		end
		if bd.hot then
			b.BackgroundColor3 = Color3.fromRGB(70, 22, 18)
			b.UIStroke.Color = Ui.C.red
		end
		b.Parent = list
		first = first or b
	end
	local close = Ui.button(opts.close or "Fechar", Ui.closeModal, { LayoutOrder = nextOrder(), BackgroundTransparency = 1, TextColor3 = Ui.C.mute })
	close.Parent = frame
	current = frame
	if UserInputService.GamepadEnabled then
		GuiService.SelectedObject = first or close
	end
	return frame
end

return Ui
