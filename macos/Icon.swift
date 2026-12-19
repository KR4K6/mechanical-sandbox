import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1])
func grey(_ n: Int, alpha: CGFloat = 1) -> NSColor {
    NSColor(srgbRed: CGFloat(n >> 16) / 255, green: CGFloat((n >> 8) & 255) / 255, blue: CGFloat(n & 255) / 255, alpha: alpha)
}

func tile(_ path: NSBezierPath, _ a: Int, _ b: Int, _ angle: CGFloat = -80) {
    NSGradient(starting: grey(a), ending: grey(b))!.draw(in: path, angle: angle)
}
func shape(_ corners: [(Int,Int)]) -> NSBezierPath {
    let path = NSBezierPath()
    for (i,p) in corners.enumerated() {
        let q = NSPoint(x: p.0, y: 1024-p.1)
        if i == 0 { path.move(to: q) } else { path.line(to: q) }
    }
    path.close()
    return path
}
func castShadow(_ dy: CGFloat, _ blur: CGFloat, _ alpha: CGFloat, _ draw: () -> Void) {
    NSGraphicsContext.saveGraphicsState()
    let shadow = NSShadow()
    shadow.shadowColor = grey(0x12161a, alpha: alpha)
    shadow.shadowOffset = NSSize(width: 0, height: -dy)
    shadow.shadowBlurRadius = blur
    shadow.set()
    draw()
    NSGraphicsContext.restoreGraphicsState()
}
for base in [16,32,128,256,512] {
    for scale in [1,2] {
        let n = base*scale
        let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8,
                                    samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                                    bytesPerRow: 0, bitsPerPixel: 0)!
        let context = NSGraphicsContext(bitmapImageRep: image)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = context
        let r = CGFloat(n)/1024
        context.cgContext.scaleBy(x: r, y: r)
        let baseplate = NSBezierPath(roundedRect: NSRect(x:100, y:100, width:824, height:824), xRadius:185, yRadius:185)
        castShadow(13*r, 22*r, 0.32) {
            NSColor.white.setFill()
            baseplate.fill()
        }
        tile(baseplate, 0xffffff, 0xd5dbe1)
        let face = NSBezierPath(roundedRect: NSRect(x:108, y:111, width:808, height:805), xRadius:178, yRadius:178)
        tile(face, 0xffffff, 0xe9edf1)
        let left = shape([(238,383),(498,526),(498,812),(238,664)])
        let right = shape([(526,526),(786,383),(786,664),(526,812)])
        let top = shape([(512,202),(786,352),(512,502),(238,352)])
        let recess = shape([(512,284),(636,352),(512,420),(388,352)])
        top.windingRule = .evenOdd
        top.append(recess)
        let object = NSBezierPath()
        object.windingRule = .evenOdd
        for path in [left,right,top] { object.append(path) }
        castShadow(14*r, 15*r, 0.33) {
            NSColor.black.setFill()
            object.fill()
        }
        tile(left, 0x353c44, 0x13181f, -50)
        tile(right, 0x252a30, 0x080a0d, -130)
        tile(top, 0x515a63, 0x232831, -60)
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 2 ? "@2x" : ""
        let url = folder.appendingPathComponent("icon_\(base)x\(base)\(suffix).png")
        try image.representation(using: .png, properties: [:])!.write(to: url)
    }
}
