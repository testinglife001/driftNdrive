from django.db import models


class ModificationCategory(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class Modification(models.Model):
    category = models.ForeignKey(ModificationCategory, on_delete=models.CASCADE, related_name='modifications')
    name = models.CharField(max_length=180)
    code = models.CharField(max_length=80, blank=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class CarModification(models.Model):
    car = models.ForeignKey('cars.Car', on_delete=models.CASCADE, related_name='mod_items')
    modification = models.ForeignKey(Modification, on_delete=models.CASCADE, related_name='car_mod_items')
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('car', 'modification')


class ModificationAssetTemplate(models.Model):
    ASSET_TYPES = (
        ('image', 'Image'),
        ('overlay', 'Overlay'),
        ('decal', 'Decal'),
    )
    DEFAULT_VIEWS = (
        ('front', 'Front'),
        ('rear', 'Rear'),
        ('left', 'Left'),
        ('right', 'Right'),
        ('interior', 'Interior'),
    )

    modification = models.ForeignKey(Modification, on_delete=models.CASCADE, related_name='asset_templates')
    name = models.CharField(max_length=180)
    asset_type = models.CharField(max_length=32, choices=ASSET_TYPES, default='image')
    file = models.FileField(upload_to='mod_assets/', blank=True, null=True)
    image_url = models.URLField(blank=True)
    prompt = models.TextField(blank=True)
    default_view = models.CharField(max_length=32, choices=DEFAULT_VIEWS, default='front')
    anchor_key = models.CharField(max_length=64, blank=True)
    default_x = models.FloatField(default=0)
    default_y = models.FloatField(default=0)
    default_scale = models.FloatField(default=1)
    default_rotation = models.FloatField(default=0)
    default_z_index = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)


class CustomPreset(models.Model):
    name = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    config = models.JSONField(default=dict, blank=True)
    is_public = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name
