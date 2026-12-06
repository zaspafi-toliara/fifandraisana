# Compress new photos before adding them to the website -------------------
# Large PNG photos (1-2 MB) load slowly on mobile data. This script converts
# every image in `originals/` to:
#   assets/img/<name>.jpg     (1600 px wide, for page headers)
#   assets/img/<name>-sm.jpg  (800 px wide, page headers on phones)
#   assets/img/<name>-xs.jpg  (480 px wide, gallery on phones)
# After replacing a photo that keeps the same name, change CACHE in sw.js
# (e.g. "zaspafi-v18" -> "zaspafi-v19") so phones download the new one.
#
# install.packages("magick")   # once
library(magick)

in_dir  <- "originals"      # put the original photos here (not pushed to GitHub)
out_dir <- "assets/img"

files <- list.files(in_dir, pattern = "\\.(png|jpe?g)$", ignore.case = TRUE, full.names = TRUE)

for (f in files) {
  name <- tools::file_path_sans_ext(basename(f))
  img  <- image_read(f) |> image_trim(fuzz = 10) |> image_background("white") |> image_flatten()
  img |> image_resize("1600x1600>") |>
    image_write(file.path(out_dir, paste0(name, ".jpg")), format = "jpeg", quality = 60, interlace = "Plane")
  img |> image_resize("800x800>") |>
    image_write(file.path(out_dir, paste0(name, "-sm.jpg")), format = "jpeg", quality = 58, interlace = "Plane")
  img |> image_resize("480x480>") |>
    image_write(file.path(out_dir, paste0(name, "-xs.jpg")), format = "jpeg", quality = 60, interlace = "Plane")
  message("Done: ", name)
}
