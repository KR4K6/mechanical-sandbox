import AppKit

let w = 640, h = 352
let url = URL(fileURLWithPath: CommandLine.arguments[1])
for scale in [1,2] {
    let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w*scale, pixelsHigh: h*scale,
           bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
           bytesPerRow: 0, bitsPerPixel: 0)!
    let ctx = NSGraphicsContext(bitmapImageRep: image)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = ctx
    ctx.cgContext.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
    NSColor(white: 0.982, alpha: 1).setFill()
    NSRect(x:0,y:0,width:w,height:h).fill()
    NSColor(white:0.87,alpha:1).setFill()
    for x in stride(from: 16, to: w, by: 16) {
        for y in stride(from: 16, to: h, by: 16) where y < 72 || y > 282 {
            NSBezierPath(ovalIn: NSRect(x: CGFloat(x)-0.65,y: CGFloat(y)-0.65,width:1.3,height:1.3)).fill()
        }
    }
    func label(_ text:String, _ size:CGFloat, _ weight:NSFont.Weight, _ y:CGFloat, _ grey:CGFloat) {
        let s = NSAttributedString(string:text, attributes: [.font: NSFont.systemFont(ofSize:size,weight:weight),
                                 .foregroundColor: NSColor(white:grey,alpha:1)])
        s.draw(at: NSPoint(x:(640-s.size().width)/2,y:352-y-s.size().height/2))
    }
    label("Mechanical Sandbox", 25, .semibold, 45, 0.09)
    label("Перетащите приложение в папку «Программы»", 15, .medium, 305, 0.23)
    let arrow = NSBezierPath()
    arrow.move(to:NSPoint(x:276,y:195)); arrow.line(to:NSPoint(x:359,y:195))
    arrow.move(to:NSPoint(x:344,y:210)); arrow.line(to:NSPoint(x:359,y:195))
    arrow.line(to:NSPoint(x:344,y:180))
    arrow.lineWidth=3.5
    arrow.lineCapStyle = .round
    arrow.lineJoinStyle = .round
    NSColor(white:0.2,alpha:1).setStroke()
    arrow.stroke()
    NSGraphicsContext.restoreGraphicsState()
    image.size = NSSize(width:w,height:h)
    let filename = scale==1 ? "install.png" : "install@2x.png"
    try image.representation(using: .png, properties: [:])!.write(to: url.appendingPathComponent(filename))
}
